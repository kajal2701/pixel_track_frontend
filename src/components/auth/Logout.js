import { useNavigate } from 'react-router-dom';
import { clearAuthSession, getLoginRoute } from 'src/utils/authSession';

const Logout = () => {
  const navigate = useNavigate();

  const handleLogout = () => {
    const userType = clearAuthSession();
    navigate(getLoginRoute(userType));
  };

  return handleLogout;
};

export default Logout;
