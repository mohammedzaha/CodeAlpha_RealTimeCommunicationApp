/**
 * Application routes.
 * Public: /login, /register (signed-in users are redirected away).
 * Protected: everything else.
 *
 * NOTE: /spike is a temporary developer route for the Step 1 call spike. It is
 * removed once the real room page contains the call.
 */
import { Route, Routes } from 'react-router';
import GuestOnly from './auth/GuestOnly.jsx';
import RequireAuth from './auth/RequireAuth.jsx';
import CallSpike from './pages/CallSpike.jsx';
import Home from './pages/Home.jsx';
import Login from './pages/Login.jsx';
import NotFound from './pages/NotFound.jsx';
import Register from './pages/Register.jsx';
import Room from './pages/Room.jsx';

export default function App() {
  return (
    <Routes>
      <Route element={<GuestOnly />}>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
      </Route>

      <Route element={<RequireAuth />}>
        <Route path="/" element={<Home />} />
        <Route path="/room/:code" element={<Room />} />
        <Route path="/spike" element={<CallSpike />} />
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}