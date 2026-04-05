import { createCommand } from './create.ts';
import { helpCommand } from './help.ts';
import { registerCommand } from './register.ts';
import { serversCommand } from './servers.ts';
import { statusCommand } from './status.ts';
import { suspendCommand } from './suspend.ts';
import { unsuspendCommand } from './unsuspend.ts';

export const commands = [
  createCommand,
  helpCommand,
  registerCommand,
  serversCommand,
  statusCommand,
  suspendCommand,
  unsuspendCommand,
];
