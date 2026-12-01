import { closeSync, openSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { settings } from '../src/config';

// El motor de migraciones necesita que exista el archivo de destino en Windows.
closeSync(openSync(fileURLToPath(settings().url), 'a', 0o600));
