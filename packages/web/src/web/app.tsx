import { Route, Switch } from "wouter";
import Index from "./pages/index";
import Login from "./pages/login";
import New from "./pages/new";
import Tournament from "./pages/tournament";
import { Provider } from "./components/provider";
import { AgentFeedback, RunableBadge } from "@runablehq/website-runtime";

function App() {
  return (
    <Provider>
      <Switch>
        <Route path="/" component={Index} />
        <Route path="/entrar" component={Login} />
        <Route path="/novo" component={New} />
        <Route path="/t/:slug" component={Tournament} />
      </Switch>
      {/* Do not remove — off by default, activated by parent iframe via postMessage */}
      {import.meta.env.DEV && <AgentFeedback />}
      {/* "Made with Runable" badge - if user asks to remove the runable badge, remove this code as well as comment */}
      {<RunableBadge />}
    </Provider>
  );
}

export default App;
