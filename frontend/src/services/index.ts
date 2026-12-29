/**
 * Service layer: one module per backend area. Components and stores import from here
 * and never call `fetch` directly - all HTTP goes through `lib/api-client`.
 */
export { contentService } from "./content.service";
export { catalogService } from "./catalog.service";
export { builderService } from "./builder.service";
export { orderService } from "./order.service";
export { authService } from "./auth.service";
