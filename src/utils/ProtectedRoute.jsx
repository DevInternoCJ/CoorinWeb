import React from "react";
import { Navigate, Outlet } from "react-router-dom";
import { useUserStore } from "../contextGlobal/userStore";
import { isTokenValid } from "../services/auth/session";
import useSessionControl from "../hooks/useSessionControl";

const ProtectedRoute = ({ redirectTo = "/" }) => {
  const isAuthenticated = useUserStore((state) => state.isAuthenticated);
  const hasSession = isAuthenticated && isTokenValid();
  useSessionControl(hasSession);

  if (!hasSession) {
    return <Navigate to={redirectTo} replace />;
  }

  return <Outlet />;
};

export default ProtectedRoute;