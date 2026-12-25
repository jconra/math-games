// GRAPHICS MEMORY, COUNTED (Mathwood Valley). The code itself lives in shared/gpumem.js now, as it was here (the shared
// governor's ?perf overlay reads it: shared/governor.js); this keeps the names Mathwood's files import.
//   watchGpuMemory(renderer), gpuMemory(renderer)
export * from '../../shared/gpumem.js';
