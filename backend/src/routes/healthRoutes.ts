import type express from 'express';
import { resolveAiProviderStatus } from '../../../ai-engine/llm/providerConfig.ts';
import { requireAuth } from '../middleware/authMiddleware.ts';

export function mountHealthRoutes(app: express.Express) {
  app.get('/api/v1/health', async (_req, res) => {
    const provider = await resolveAiProviderStatus();
    res.json({
      status: 'ok',
      service: 'nexus-ai-api',
      zeroCostMode: provider.zeroCost,
      as_of: new Date().toISOString(),
    });
  });

  app.get('/api/v1/infra/status', requireAuth, async (_req, res) => {
    const provider = await resolveAiProviderStatus();
    res.json({
      zero_cost_enforced: provider.zeroCost,
      monthly_budget_target_inr: provider.zeroCost ? 0 : null,
      billing_lock_enabled: !provider.paidCloudAiAllowed,
      cloud_sql_removed: true,
      firebase_removed: true,
      ai: {
        configured_provider: provider.configuredProvider,
        active_mode: provider.activeMode,
        status_code: provider.statusCode,
        status_label: provider.label,
        status_message: provider.message,
        model: provider.model,
        gemini_key_configured: provider.geminiKeyConfigured,
        ollama_url: provider.ollamaUrl,
        ollama_reachable: provider.ollamaReachable,
      },
      database: {
        schema_sql_path: 'database/schemas/schema.sql',
        docker_compose_path: 'docker-compose.yml',
        cloud_sql_dependency: false,
      },
    });
  });
}
