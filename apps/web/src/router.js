// Hash routes: #/login, #/signup, #/dashboard, #/components.
export const go = (route) => {
  window.location.hash = `/${route}`;
};
