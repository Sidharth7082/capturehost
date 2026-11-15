/** One-off deploy runner (deleted after use). */
import { loadEnvFile } from './src/utils/env.js';
import { loadConfig } from './src/config.js';
import { createLogger } from './src/logger.js';
import { openDatabase } from './src/db/connection.js';
import { getProject, getProjectByName, getDeployment } from './src/db/projects.repo.js';
import { DeploymentService } from './src/services/deployments.js';
import { CaddyService } from './src/services/caddy.js';
import { DockerService } from './src/services/docker.js';
import { GithubService } from './src/services/github.js';
import { NotificationService } from './src/services/notifications.js';

loadEnvFile();
const config = loadConfig();
const logger = createLogger(config);
const db = openDatabase(config.dbPath);

const project = getProjectByName(db, 'capture-club');
if (!project) throw new Error('capture-club project not found');

const caddy = new CaddyService({ db, config, logger });
const docker = new DockerService({ config, logger });
const notifications = new NotificationService({ db, config, logger });
const github = new GithubService({ db, config, logger, notifications });
const deployments = new DeploymentService({
  db,
  config,
  logger,
  client: docker.buildClient(),
  onLog: (deploymentId, line) => console.log(`[${deploymentId}] ${line}`),
  caddy,
  integrationToken: () => github.tokenForClone(),
  onEvent: (event) => console.log('EVENT', JSON.stringify(event)),
});

const deploymentId = deployments.enqueueDeploy(getProject(db, project.id)!, 'manual');
console.log(`deployment #${deploymentId} queued`);

const terminal = new Set(['live', 'failed', 'cancelled', 'rolled-back']);
const started = Date.now();
let last = '';
for (;;) {
  await new Promise((resolve) => setTimeout(resolve, 2000));
  const row = getDeployment(db, deploymentId);
  if (!row) throw new Error('deployment row vanished');
  if (row.status !== last) {
    console.log(`status: ${row.status}`);
    last = row.status;
  }
  if (terminal.has(row.status)) {
    console.log(JSON.stringify({ id: row.id, status: row.status, containerId: row.container_id, error: row.error }, null, 2));
    break;
  }
  if (Date.now() - started > 12 * 60_000) {
    console.log('TIMEOUT');
    break;
  }
}
db.close();
process.exit(0);
