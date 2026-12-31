// coord-status.ts — Statut coordination
// Projet : MidasERP

export function status() {
  return {
    project: "MidasERP",
    coordinator_model: "opencode/iceman-free",
    max_parallel_agents: 10,
    rsi_enabled: true,
    circuit_breaker_enabled: true,
    saga_enabled: true,
  };
}

if (require.main === module) {
  console.log(JSON.stringify(status(), null, 2));
}