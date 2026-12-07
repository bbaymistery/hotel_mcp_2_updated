import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { loadEnvFileIfExists, parsePort } from '../../src/config.js';

describe('parsePort', () => {
  it('defaults to 3001 when PORT is not set', () => {
    expect(parsePort(undefined)).toBe(3001);
  });

  it('accepts a valid port string', () => {
    expect(parsePort('8080')).toBe(8080);
  });

  it.each(['', 'abc', '0', '-1', '65536', '30.5'])('rejects %j', (raw) => {
    expect(() => parsePort(raw)).toThrow('Invalid PORT');
  });
});

describe('loadEnvFileIfExists', () => {
  const VAR = 'MMO_CONFIG_TEST_VAR';
  let dir: string | undefined;

  afterEach(() => {
    delete process.env[VAR];
    if (dir) rmSync(dir, { recursive: true, force: true });
    dir = undefined;
  });

  it('returns false and does not throw when the file is missing', () => {
    expect(loadEnvFileIfExists(join(tmpdir(), 'mmo-does-not-exist', 'vars'))).toBe(false);
  });

  it('loads variables when the file exists', () => {
    dir = mkdtempSync(join(tmpdir(), 'mmo-config-'));
    const file = join(dir, 'vars');
    writeFileSync(file, `${VAR}=hello\n`);

    expect(loadEnvFileIfExists(file)).toBe(true);
    expect(process.env[VAR]).toBe('hello');
  });
});
