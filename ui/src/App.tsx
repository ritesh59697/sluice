import { DemoApp } from "./DemoApp";
import { Landing } from "./landing/Landing";
import { site } from "./site";

/** Two pages, no router: the landing page at /, the four-pane demo screen at /app. */
export function App() {
  const path = window.location.pathname.replace(/\/+$/, "");
  return path === site.appPath ? <DemoApp /> : <Landing />;
}
