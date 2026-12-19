import {lazy, Suspense, useEffect, useState} from 'react';
import {MotionProvider} from '@ui';

const Login = lazy(() => import('./screens/Login.jsx').then((m) => ({default: m.Login})));
const Signup = lazy(() => import('./screens/Signup.jsx').then((m) => ({default: m.Signup})));
const Dashboard = lazy(() => import('./screens/Dashboard.jsx').then((m) => ({default: m.Dashboard})));
const Library = lazy(() => import('./screens/Library.jsx').then((m) => ({default: m.Library})));

// Tiny hash router: #/login, #/signup, #/dashboard, #/components.
const Leads = lazy(() => import('./screens/Leads.jsx'));
const routes = {leads: Leads, discover: Leads, companies: Leads, outreach: Leads, meetings: Leads, login: Login, signup: Signup, dashboard: Dashboard, components: Library};

function useRoute() {
  const read = () => window.location.hash.replace(/^#\/?/, '').split('/')[0] || 'login';
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const onHash = () => {
      setRoute(read());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  return route;
}

export function App() {
  const route = useRoute();
  const Screen = routes[route] ?? Dashboard; // unknown nav ids land on the dashboard for now
  return (
    <MotionProvider>
      <Suspense fallback={<div className="min-h-dvh bg-canvas" />}>
        <Screen route={route} />
      </Suspense>
    </MotionProvider>
  );
}
