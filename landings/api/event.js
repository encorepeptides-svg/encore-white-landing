import { handleEvent } from '../lib/capi.js';

export function POST(request) {
  return handleEvent(request, process.env);
}
