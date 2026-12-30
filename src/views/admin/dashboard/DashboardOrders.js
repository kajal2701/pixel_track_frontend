import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Box, TextField, InputAdornment, IconButton, Stack, CircularProgress, Select, MenuItem, FormControl, InputLabel, Typography, Tooltip } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { Search, Add, Check, Close, Delete, LocalShipping, CheckCircle, Layers, Assignment } from '@mui/icons-material';

import { exportToExcel } from '../../../utils/exportToExcel';
import ExportButton from '../../../components/shared/ExportButton';

import ParentCard from '../../../components/shared/ParentCard';
import DataTable from '../../../components/shared/DataTable';

import orderService from '../../../services/orderService';
import productionService from '../../../services/productionService';
import { formatDate, toExcelDate } from '../../../utils/helpers';

import StatusDialog from '../orders/StatusDialog';
import NotesDialog from '../orders/NotesDialog';
import NotesCell from '../orders/NotesCell';
import ProductionRequestDialog from '../orders/ProductionRequestDialog';
import DispatchDialog from '../orders/DispatchDialog';
import OrderDetailModal from '../../customer/order/OrderDetailModal';

const DashboardOrders = ({ onStatsUpdate }) => {
  const { palette } = useTheme();
  const navigate = useNavigate();

  // Server-side pagination state
  const [orders, setOrders] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(0); // 0-indexed for MUI
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  // Sorting state (order_id, created_at, pickup_date, final_length)
  const [sortBy, setSortBy] = useState('created_at');
  const [sortOrder, setSortOrder] = useState('desc');

  // Dialog States
  const [statusDialog, setStatusDialog] = useState({ open: false, type: null, order: null });
  const [notesDialog, setNotesDialog] = useState({ open: false, order: null });
  const [productionDialog, setProductionDialog] = useState({ open: false, order: null, inventoryResult: null });
  const [dispatchDialog, setDispatchDialog] = useState({ open: false, order: null });
  const [detailModal, setDetailModal] = useState({ open: false, order: null });

  // Debounce search input
  const debounceRef = useRef(null);
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setDebouncedSearch(searchQuery);
      setPage(0); // Reset to first page on search change
    }, 300);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [searchQuery]);

  // Fetch paginated orders
  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        page: page + 1, // API uses 1-indexed pages
        limit: rowsPerPage,
        sort_by: sortBy,
        sort_order: sortOrder,
      };
      if (statusFilter !== 'All') params.status = statusFilter;
      if (debouncedSearch) params.search = debouncedSearch;

      const res = await orderService.getOrdersPaginated(params);

      const formatted = res.data.map((o) => ({
        ...o,
        formatted_created_at: formatDate(o.created_at),
        formatted_pickup_date: o.pickup_date ? formatDate(o.pickup_date) : '—',
        final_length: `${o.final_length} ft`,
      }));
      setOrders(formatted);
      setTotalCount(res.pagination.total);

      // Update stats in parent
      if (onStatsUpdate && res.summary) {
        const s = res.summary;
        onStatsUpdate({
          totalOrders: s.total,
          pendingOrders: s.pending,
          completedOrders: s.completed,
          processingOrders: s.total - s.pending - s.completed - s.cancelled,
          totalCustomers: 892,
          totalRevenue: 45678.50,
          lowStockItems: 12,
          outOfStockItems: 3,
        });
      }
    } catch (err) {
      toast.error(err.message || 'Failed to fetch orders.');
    } finally {
      setLoading(false);
    }
  }, [page, rowsPerPage, statusFilter, debouncedSearch, sortBy, sortOrder, onStatsUpdate]);

  useEffect(() => { fetchOrders(); }, [fetchOrders]);

  // Reset page when status filter changes
  useEffect(() => { setPage(0); }, [statusFilter]);

  // Page change handlers for DataTable
  const handleServerPageChange = (newPage) => setPage(newPage);
  const handleServerRowsPerPageChange = (newRowsPerPage) => {
    setRowsPerPage(newRowsPerPage);
    setPage(0);
  };
  const handleServerSortChange = (newSortBy, newSortOrder) => {
    setSortBy(newSortBy);
    setSortOrder(newSortOrder);
    setPage(0);
  };

  // Action Handlers
  const openStatusDialog = (type, order) => setStatusDialog({ open: true, type, order });
  const closeStatusDialog = () => setStatusDialog({ open: false, type: null, order: null });

  const openNotesDialog = (order) => setNotesDialog({ open: true, order });
  const closeNotesDialog = () => setNotesDialog({ open: false, order: null });

  const openProductionDialog = (order, inventoryResult) => setProductionDialog({ open: true, order, inventoryResult });
  const closeProductionDialog = () => setProductionDialog({ open: false, order: null, inventoryResult: null });

  const openDispatchDialog = (order) => setDispatchDialog({ open: true, order });
  const closeDispatchDialog = () => setDispatchDialog({ open: false, order: null });

  const openDetailModal = (order) => setDetailModal({ open: true, order });
  const closeDetailModal = () => setDetailModal({ open: false, order: null });

  const handleSaveNotes = async (order, notes) => {
    setActionLoading(true);
    try {
      await orderService.updateNotes(order.id, notes);
      toast.success('Notes updated');
      await fetchOrders();
      closeNotesDialog();
    } catch (err) {
      toast.error(err.message || 'Failed to save notes.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDispatchConfirm = async (order, location, sourceLocation, assignedTechId) => {
    setActionLoading(true);
    try {
      await orderService.updateStatus(order.id, 'Ready for Pickup/Delivery', location, sourceLocation, assignedTechId);
      toast.success(`Order dispatched`);
      await fetchOrders();
      closeDispatchDialog();
    } catch (err) {
      toast.error('Failed to dispatch order.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleStatusConfirm = async (type, order, options = {}) => {
    const statusMap = {
      CONFIRM: 'Confirmed',
      CANCEL: 'Cancelled',
      READY: 'Ready',
      PICKUP_DELIVERY: 'Ready for Pickup/Delivery',
      COMPLETE: 'Completed',
    };

    if (type === 'DELETE') {
      setActionLoading(true);
      try {
        await orderService.deleteOrder(order.id);
        toast.success(`Order deleted.`);
        await fetchOrders();
        closeStatusDialog();
      } catch (err) {
        toast.error('Failed to delete order.');
      } finally {
        setActionLoading(false);
      }
      return;
    }

    if (type === 'CONFIRM' && options.action === 'request-modification') {
      setActionLoading(true);
      try {
        await orderService.requestModification(order.id, options.payload);
        toast.success(`Modification applied`);
        await fetchOrders();
        closeStatusDialog();
      } catch (err) {
        toast.error('Failed to request modification.');
      } finally {
        setActionLoading(false);
      }
      return;
    }

    if (type === 'CONFIRM' && options.action === 'awaiting-material') {
      setActionLoading(true);
      try {
        await orderService.updateStatus(order.id, 'Awaiting material');
        toast.success(`Order → Awaiting material`);
        await fetchOrders();
        closeStatusDialog();
        navigate('/admin/inventory');
      } catch (err) {
        toast.error('Failed to move order.');
      } finally {
        setActionLoading(false);
      }
      return;
    }

    if (type === 'CONFIRM' && options.action === 'request-production') {
      // Only open production dialog — no confirm API call here
      // Confirm will be called after production is created successfully
      closeStatusDialog();
      openProductionDialog(order, options.inventoryResult);
      return;
    }

    if (type === 'CONFIRM' && (!options.action || options.action === 'confirm')) {
      setActionLoading(true);
      try {
        await orderService.confirmOrder(order.id);
        toast.success(`Order → Confirmed`);
        await fetchOrders();
        closeStatusDialog();
      } catch (err) {
        toast.error('Failed to confirm order.');
      } finally {
        setActionLoading(false);
      }
      return;
    }

    const newStatus = statusMap[type];
    if (!newStatus) return;

    setActionLoading(true);
    try {
      await orderService.updateStatus(order.id, newStatus);
      toast.success(`Order → ${newStatus}`);
      await fetchOrders();
      closeStatusDialog();
    } catch (err) {
      toast.error('Failed to update status.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleProductionRequest = async (requestData) => {
    setActionLoading(true);
    try {
      const { order, inventoryResult, assignee, notes } = requestData;
      const payload = {
        order_id: order.order_id,
        color: order.color,
        channel_length: order.channel_length,
        needs: {
          slittedPieces: inventoryResult?.slittedUsed || 0,
          fullRollPieces: inventoryResult?.fullRollUsed || 0,
        },
        assignee: assignee?.id || null,
        source_type: ((inventoryResult?.slittedUsed || 0) > 0) ? 'Slitted' : 'Full Roll',
        notes: notes || ''
      };
      await productionService.createProductionRequest(payload);
      toast.success('Production request created.');

      // Now confirm the order (holds Ready Channel inventory)
      await orderService.confirmOrder(order.id);
      toast.success(`Order ${order.order_id} → Confirmed`);

      // Then move to Awaiting production
      await orderService.updateStatus(order.id, 'Awaiting production');
      await fetchOrders();
      closeProductionDialog();
    } catch (err) {
      toast.error('Failed to request production.');
    } finally {
      setActionLoading(false);
    }
  };

  // Export handler: fetches ALL matching records for export
  const handleExport = async () => {
    try {
      const params = {};
      if (statusFilter !== 'All') params.status = statusFilter;
      if (debouncedSearch) params.search = debouncedSearch;

      const res = await orderService.getAllOrders(params);
      const exportData = res.data.map((o) => {
        let lengthVal = o.final_length;
        if (typeof lengthVal === 'string') {
          const numStr = lengthVal.replace(/[^0-9.]/g, '');
          if (numStr !== '') lengthVal = parseFloat(numStr);
        }
        return {
          ...o,
          formatted_created_at: toExcelDate(o.created_at) || '—',
          formatted_pickup_date: o.pickup_date ? (toExcelDate(o.pickup_date) || '—') : '—',
          final_length: lengthVal,
        };
      });
      await exportToExcel(exportData, exportColumns, 'Orders', 'Orders.xlsx');
    } catch (err) {
      toast.error(err.message || 'Failed to export orders.');
    }
  };

  // Table Columns
  const columns = [
    {
      field: 'order_id',
      label: 'Order #',
      bold: true,
      width: '160px',
      minWidth: '160px',
      render: (row) => {
        const hasProduction = !!row.linked_production_id;
        const isBatch = hasProduction && row.linked_order_count > 1;

        if (row.order_status !== 'Awaiting production' || !hasProduction) {
          return <Typography variant="h6" fontWeight="600">{row.order_id}</Typography>;
        }

        return (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <Typography variant="h6" fontWeight="600">{row.order_id}</Typography>
            <Tooltip title={isBatch ? "Batch Production" : "Individual Production"} placement="top">
              <Box sx={{ display: 'flex', alignItems: 'center' }}>
                {isBatch ? (
                  <Layers sx={{ fontSize: 18, color: 'warning.main' }} />
                ) : (
                  <Assignment sx={{ fontSize: 18, color: 'error.main' }} />
                )}
              </Box>
            </Tooltip>
          </Box>
        );
      }
    },
    {
      field: 'linked_production_id',
      label: 'Batch Production',
      width: '140px',
      minWidth: '140px',
      sortValue: (row) => {
        const hasProduction = !!row.linked_production_id;
        const isBatch = hasProduction && row.linked_order_count > 1;
        return isBatch ? row.linked_production_id : '';
      },
      render: (row) => {
        const hasProduction = !!row.linked_production_id;
        const isBatch = hasProduction && row.linked_order_count > 1;

        if (!hasProduction || !isBatch) return <Typography variant="h6" color="text.secondary">—</Typography>;

        return (
          <Box
            onClick={(e) => {
              e.stopPropagation();
              navigate('/admin/production', { state: { search: String(row.linked_production_id) } });
            }}
            sx={{ cursor: 'pointer', display: 'inline-block' }}
          >
            <Typography variant="h6" fontWeight="600" color="primary.main" sx={{ textDecoration: 'underline' }}>
              {row.linked_production_id}
            </Typography>
          </Box>
        );
      }
    },
    { field: 'customer_tag', label: 'Customer Tag', bold: true, width: '130px' },
    {
      field: 'pickup_date',
      label: 'Pick Up Date',
      width: '180px',
      minWidth: '180px',
      render: (row) => <Typography variant="h6" fontWeight="400">{row.formatted_pickup_date}</Typography>
    },
    { field: 'contact_name', label: 'Customer', bold: true, width: '130px' },
    { field: 'color', label: 'Color', type: 'chip', chipColor: () => 'info', width: '250px', minWidth: '250px' },
    { field: 'final_length', label: 'Length', bold: true, width: '100px', sortType: 'numeric' },
    {
      field: 'created_at',
      label: 'Created Date',
      width: '140px',
      minWidth: '140px',
      render: (row) => <Typography variant="h6" fontWeight="400">{row.formatted_created_at}</Typography>
    },
    {
      field: 'order_status',
      label: 'Status',
      type: 'chip',
      chipColor: (status) => {
        const map = {
          Pending: 'warning', Confirmed: 'success', 'Awaiting production': 'primary',
          'Awaiting material': 'secondary', Ready: 'info', 'Ready for Pickup/Delivery': '#00897B',
          Completed: '#6D4C41', Cancelled: 'error'
        };
        return map[status] || 'default';
      },
      width: '180px',
      minWidth: '180px',
    },
    { field: 'notes', label: 'Notes', width: '150px' },
    { field: 'actions', label: 'Actions', width: '180px' },
  ];

  const buildRows = (orders) => orders.map((order) => ({
    ...order,
    customer_tag: order.customer_tag || '—',
    notes: (
      <Box onClick={(e) => e.stopPropagation()}>
        <NotesCell order={order} onOpenNotes={openNotesDialog} />
      </Box>
    ),
    actions: (
      <Stack direction="row" gap={0.5} flexWrap="wrap"
        onClick={(e) => e.stopPropagation()}>
        {order.order_status === 'Pending' && (
          <>
            <IconButton size="small" sx={{ color: palette.success.main }} onClick={() => openStatusDialog('CONFIRM', order)} title="Confirm">
              <Check fontSize="small" />
            </IconButton>
            <IconButton size="small" sx={{ color: palette.error.main }} onClick={() => openStatusDialog('CANCEL', order)} title="Cancel">
              <Close fontSize="small" />
            </IconButton>
          </>
        )}
        {order.order_status === 'Confirmed' && (
          <>
            <IconButton size="small" sx={{ color: palette.info.main }} onClick={() => openStatusDialog('READY', order)} title="Mark Ready">
              <CheckCircle fontSize="small" />
            </IconButton>
            <IconButton size="small" sx={{ color: palette.error.main }} onClick={() => openStatusDialog('CANCEL', order)} title="Cancel">
              <Close fontSize="small" />
            </IconButton>
          </>
        )}
        {order.order_status === 'Awaiting production' && (
          <IconButton size="small" sx={{ color: palette.error.main }} onClick={() => openStatusDialog('CANCEL', order)} title="Cancel">
            <Close fontSize="small" />
          </IconButton>
        )}
        {order.order_status === 'Awaiting material' && (
          <>
            <IconButton size="small" sx={{ color: palette.success.main }} onClick={() => openStatusDialog('CONFIRM', order)} title="Confirm">
              <Check fontSize="small" />
            </IconButton>
            <IconButton size="small" sx={{ color: palette.primary.main }} onClick={() => navigate('/admin/inventory')} title="Add Inventory">
              <Add fontSize="small" />
            </IconButton>
            <IconButton size="small" sx={{ color: palette.error.main }} onClick={() => openStatusDialog('CANCEL', order)} title="Cancel">
              <Close fontSize="small" />
            </IconButton>
          </>
        )}
        {order.order_status === 'Ready' && (
          <>
            <IconButton size="small" sx={{ color: palette.success.main }} onClick={() => openDispatchDialog(order)} title="Ready for Pickup/Delivery">
              <LocalShipping fontSize="small" />
            </IconButton>
            <IconButton size="small" sx={{ color: palette.error.main }} onClick={() => openStatusDialog('CANCEL', order)} title="Cancel">
              <Close fontSize="small" />
            </IconButton>
          </>
        )}
        {order.order_status === 'Ready for Pickup/Delivery' && (
          <>
            <IconButton size="small" sx={{ color: palette.success.main }} onClick={() => openStatusDialog('COMPLETE', order)} title="Complete Order">
              <CheckCircle fontSize="small" />
            </IconButton>
            <IconButton size="small" sx={{ color: palette.error.main }} onClick={() => openStatusDialog('CANCEL', order)} title="Cancel">
              <Close fontSize="small" />
            </IconButton>
            <IconButton size="small" sx={{ color: palette.error.main }} onClick={() => openStatusDialog('DELETE', order)} title="Delete">
              <Delete fontSize="small" />
            </IconButton>
          </>
        )}
        {order.order_status !== 'Ready for Pickup/Delivery' && (
          <IconButton size="small" sx={{ color: palette.error.main }} onClick={() => openStatusDialog('DELETE', order)} title="Delete">
            <Delete fontSize="small" />
          </IconButton>
        )}
      </Stack>
    )
  }));

  const exportColumns = [
    { field: 'order_id', label: 'Order #' },
    { field: 'linked_production_id', label: 'Batch Production' },
    { field: 'customer_tag', label: 'Customer Tag' },
    { field: 'formatted_pickup_date', label: 'Pick Up Date' },
    { field: 'contact_name', label: 'Customer' },
    { field: 'color', label: 'Color' },
    { field: 'final_length', label: 'Length (In Feet)' },
    { field: 'formatted_created_at', label: 'Created Date' },
    { field: 'order_status', label: 'Status' },
  ];

  return (
    <>
      <ParentCard title={
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
          <Box component="span">Orders Management</Box>
          <ExportButton onClick={handleExport} />
        </Box>
      }>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} mb={3}>
          <TextField
            fullWidth
            placeholder="Search orders..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <Search sx={{ color: palette.text.secondary }} />
                </InputAdornment>
              ),
            }}
            size="small"
          />
          <FormControl size="small" sx={{ minWidth: 200 }}>
            <InputLabel>Status</InputLabel>
            <Select
              value={statusFilter}
              label="Status"
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <MenuItem value="All">All Statuses</MenuItem>
              <MenuItem value="Pending">Pending</MenuItem>
              <MenuItem value="Confirmed">Confirmed</MenuItem>
              <MenuItem value="Awaiting production">Awaiting production</MenuItem>
              <MenuItem value="Awaiting material">Awaiting material</MenuItem>
              <MenuItem value="Ready">Ready</MenuItem>
              <MenuItem value="Ready for Pickup/Delivery">Ready for Pickup/Delivery</MenuItem>
              <MenuItem value="Completed">Completed</MenuItem>
              <MenuItem value="Cancelled">Cancelled</MenuItem>
            </Select>
          </FormControl>

          <Box sx={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gap: 0.5,
            px: 2,
            py: 0.5,
            bgcolor: (theme) => theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.05)' : 'grey.50',
            border: '1px solid',
            borderColor: 'divider',
            borderRadius: 1,
            minWidth: 180
          }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Layers sx={{ fontSize: 16, color: 'warning.main' }} />
              <Typography variant="caption" fontWeight={600} color="text.secondary">Batch Production</Typography>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Assignment sx={{ fontSize: 16, color: 'error.main' }} />
              <Typography variant="caption" fontWeight={600} color="text.secondary">Individual Production</Typography>
            </Box>
          </Box>
        </Stack>

        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
            <CircularProgress />
          </Box>
        ) : (
          <DataTable
            rows={buildRows(orders)}
            columns={columns}
            defaultRows={rowsPerPage}
            emptyMessage="No orders found."
            serverSide
            totalCount={totalCount}
            serverPage={page}
            serverRowsPerPage={rowsPerPage}
            onServerPageChange={handleServerPageChange}
            onServerRowsPerPageChange={handleServerRowsPerPageChange}
            serverSortBy={sortBy}
            serverSortOrder={sortOrder}
            onServerSortChange={handleServerSortChange}
            sortableFields={['order_id', 'created_at', 'pickup_date', 'final_length']}
            onRowClick={(row) => {
              if (row.order_status === 'Completed' || row.order_status === 'Awaiting production') {
                openDetailModal(row);
              }
            }}
          />
        )}
      </ParentCard>

      <StatusDialog
        open={statusDialog.open}
        type={statusDialog.type}
        order={statusDialog.order}
        onClose={closeStatusDialog}
        onConfirm={handleStatusConfirm}
        onOverrideModification={async (order) => {
          setActionLoading(true);
          try {
            const response = await orderService.overrideModification(order.id);
            toast.success('Approval overridden successfully.');
            await fetchOrders();
            if (response && response.data) {
              setStatusDialog(prev => ({ ...prev, order: response.data }));
            }
          } catch (err) {
            toast.error(err.message || 'Failed to override approval.');
          } finally {
            setActionLoading(false);
          }
        }}
        loading={actionLoading}
      />
      <NotesDialog open={notesDialog.open} order={notesDialog.order} onClose={closeNotesDialog} onSave={handleSaveNotes} loading={actionLoading} />
      <ProductionRequestDialog open={productionDialog.open} order={productionDialog.order} inventoryResult={productionDialog.inventoryResult} onClose={closeProductionDialog} onSubmit={handleProductionRequest} loading={actionLoading} />
      <DispatchDialog open={dispatchDialog.open} order={dispatchDialog.order} onClose={closeDispatchDialog} onConfirm={handleDispatchConfirm} loading={actionLoading} />
      <OrderDetailModal open={detailModal.open} order={detailModal.order} onClose={closeDetailModal} />
    </>
  );
};

export default DashboardOrders;
