import pkg from '../../../../package.json';
import { createVersionHandler } from 'snuggly-nudger/server';

export const { GET } = createVersionHandler({ version: pkg.version });
