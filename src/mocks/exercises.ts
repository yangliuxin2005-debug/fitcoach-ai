/**
 * @deprecated Phase 2C 起动作数据迁移到 `@/domain/exerciseCatalog`。
 * 这里保留再导出，避免历史引用失效。
 */
export { exercises, exerciseList, exerciseCatalog, getExercise } from '@/domain/exerciseCatalog';
export type { CatalogExercise as ExerciseMock } from '@/domain/exerciseCatalog';
