import { APP_NAME } from '@chess-guruz/shared';

/**
 * Placeholder entry point.
 *
 * The NestJS bootstrap replaces the body of this file when the first HTTP surface
 * lands — `/healthz` in T-001-31, with the request-context integration test in
 * T-001-14 as the first thing that needs a booted application. Until then the file
 * exists so that `pnpm -w typecheck` and `pnpm lint` have a real target under
 * `backend/src/**` and so that the link to `@chess-guruz/shared` is compiled
 * rather than assumed.
 *
 * Layout this file will grow into (docs/conventions.md):
 *
 *   src/main.ts              bootstrap: config validation, shutdown hooks
 *   src/app.module.ts        the only place modules are wired
 *   src/config/              validated env, ClubClock wiring, Prisma client
 *   src/common/              guards, interceptors, the error filter, the envelope
 *   src/modules/<feature>/   <feature>.module.ts, .controller.ts, .service.ts, .dto.ts
 */
export const serviceName: string = `${APP_NAME}-api`;
