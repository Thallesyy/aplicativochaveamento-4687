import { authClient } from "./auth";

// Conclui um login gerenciado que voltou por redirect antes de montar as rotas.
await authClient.managedAuth.handleRedirect();
