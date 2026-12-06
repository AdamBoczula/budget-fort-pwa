// spec: docs/specs/budget/planowanie-budzetu.md
// spec: docs/specs/budget/future-month-budget-planning.md
export * from './lib/model/budget.type';
export * from './lib/model/category-budget.type';
export * from './lib/services/budget.service';
export * from './lib/services/category-budget.service';
export * from './lib/utils/budget-month-utils';
export {
  domainErr,
  domainOk,
  toPersistenceError,
  type DomainError,
  type DomainErrorCode,
  type DomainResult,
} from 'local-db';
