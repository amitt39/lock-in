begin;

-- Snapshot of data/full-stack-learning-path.json. Update this catalog in a new migration
-- when the default roadmap changes. The extras tests check the current seed against the JSON.
create table public.full_stack_extra_steps (
  position integer primary key,
  topic_id text not null unique,
  prerequisites text[] not null,
  prerequisite_only boolean not null
);

alter table public.full_stack_extra_steps enable row level security;
revoke all on public.full_stack_extra_steps from public, anon, authenticated;

insert into public.full_stack_extra_steps (position, topic_id, prerequisites, prerequisite_only) values
  (1, 'fullstack-html-concept-introduction-to-html', '{}', false),
  (2, 'fullstack-html-concept-html-document-structure', array['fullstack-html-concept-introduction-to-html'], false),
  (3, 'fullstack-html-concept-forms', array['fullstack-html-concept-html-document-structure'], false),
  (4, 'fullstack-html-concept-input-types', array['fullstack-html-concept-forms'], false),
  (5, 'fullstack-html-concept-labels', array['fullstack-html-concept-input-types'], false),
  (6, 'fullstack-html-concept-native-form-validation', array['fullstack-html-concept-input-types'], false),
  (7, 'fullstack-html-exercise-build-a-contact-form-with-native-validation', array['fullstack-html-concept-labels', 'fullstack-html-concept-native-form-validation'], false),
  (8, 'fullstack-html-concept-semantic-html', array['fullstack-html-concept-html-document-structure'], false),
  (9, 'fullstack-html-concept-links-and-navigation', array['fullstack-html-concept-html-document-structure'], false),
  (10, 'fullstack-html-concept-accessibility-fundamentals', array['fullstack-html-concept-semantic-html', 'fullstack-html-concept-labels'], false),
  (11, 'fullstack-html-concept-keyboard-navigation', array['fullstack-html-concept-accessibility-fundamentals'], false),
  (12, 'fullstack-html-exercise-build-a-semantic-blog-page', array['fullstack-html-concept-semantic-html', 'fullstack-html-concept-links-and-navigation'], false),
  (13, 'fullstack-html-exercise-build-an-accessible-login-form', array['fullstack-html-exercise-build-a-contact-form-with-native-validation', 'fullstack-html-concept-keyboard-navigation'], false),
  (14, 'fullstack-css-concept-introduction-to-css', array['fullstack-html-concept-html-document-structure'], false),
  (15, 'fullstack-css-concept-element-class-and-id-selectors', array['fullstack-css-concept-introduction-to-css'], false),
  (16, 'fullstack-css-concept-cascade', array['fullstack-css-concept-element-class-and-id-selectors'], false),
  (17, 'fullstack-css-concept-specificity', array['fullstack-css-concept-cascade'], false),
  (18, 'fullstack-css-concept-css-box-model', array['fullstack-css-concept-introduction-to-css'], false),
  (19, 'fullstack-css-concept-css-units', array['fullstack-css-concept-css-box-model'], false),
  (20, 'fullstack-css-concept-flexbox-fundamentals', array['fullstack-css-concept-css-box-model'], false),
  (21, 'fullstack-css-concept-css-grid-fundamentals', array['fullstack-css-concept-css-box-model'], false),
  (22, 'fullstack-responsive-web-design-concept-viewport-meta-tag', array['fullstack-html-concept-html-document-structure'], false),
  (23, 'fullstack-responsive-web-design-concept-media-queries', array['fullstack-responsive-web-design-concept-viewport-meta-tag'], false),
  (24, 'fullstack-responsive-web-design-concept-mobile-first-design', array['fullstack-responsive-web-design-concept-media-queries', 'fullstack-css-concept-css-units'], false),
  (25, 'fullstack-css-exercise-build-a-responsive-card-layout', array['fullstack-css-concept-css-grid-fundamentals', 'fullstack-responsive-web-design-concept-mobile-first-design'], false),
  (26, 'fullstack-responsive-web-design-exercise-build-a-mobile-friendly-form', array['fullstack-html-exercise-build-a-contact-form-with-native-validation', 'fullstack-html-concept-accessibility-fundamentals', 'fullstack-css-concept-flexbox-fundamentals', 'fullstack-responsive-web-design-concept-mobile-first-design'], false),
  (27, 'fullstack-internet-and-web-fundamentals-concept-client-server-architecture', '{}', false),
  (28, 'fullstack-internet-and-web-fundamentals-concept-http-and-https-fundamentals', array['fullstack-internet-and-web-fundamentals-concept-client-server-architecture'], false),
  (29, 'fullstack-internet-and-web-fundamentals-concept-request-response-lifecycle', array['fullstack-internet-and-web-fundamentals-concept-http-and-https-fundamentals'], false),
  (30, 'fullstack-internet-and-web-fundamentals-concept-browser-developer-tools', '{}', false),
  (31, 'fullstack-internet-and-web-fundamentals-exercise-analyze-a-network-request', array['fullstack-internet-and-web-fundamentals-concept-request-response-lifecycle', 'fullstack-internet-and-web-fundamentals-concept-browser-developer-tools'], false),
  (32, 'fullstack-git-and-github-concept-version-control-fundamentals', '{}', false),
  (33, 'fullstack-git-and-github-concept-local-repository', array['fullstack-git-and-github-concept-version-control-fundamentals'], false),
  (34, 'fullstack-git-and-github-concept-git-commit', array['fullstack-git-and-github-concept-local-repository'], false),
  (35, 'fullstack-git-and-github-concept-branches', array['fullstack-git-and-github-concept-git-commit'], false),
  (36, 'fullstack-git-and-github-concept-git-merge', array['fullstack-git-and-github-concept-branches'], false),
  (37, 'fullstack-git-and-github-concept-remote-repository', array['fullstack-git-and-github-concept-local-repository'], false),
  (38, 'fullstack-git-and-github-concept-git-push', array['fullstack-git-and-github-concept-remote-repository', 'fullstack-git-and-github-concept-git-commit'], false),
  (39, 'fullstack-git-and-github-exercise-create-a-pull-request', array['fullstack-git-and-github-concept-git-push', 'fullstack-git-and-github-concept-branches'], false),
  (40, 'fullstack-javascript-fundamentals-concept-introduction-to-javascript', array['fullstack-html-concept-html-document-structure'], false),
  (41, 'fullstack-javascript-fundamentals-concept-variables', array['fullstack-javascript-fundamentals-concept-introduction-to-javascript'], false),
  (42, 'fullstack-javascript-fundamentals-concept-primitive-data-types', array['fullstack-javascript-fundamentals-concept-variables'], false),
  (43, 'fullstack-javascript-fundamentals-concept-conditional-statements', array['fullstack-javascript-fundamentals-concept-primitive-data-types'], false),
  (44, 'fullstack-javascript-fundamentals-concept-for-loops', array['fullstack-javascript-fundamentals-concept-conditional-statements'], false),
  (45, 'fullstack-javascript-fundamentals-concept-functions', array['fullstack-javascript-fundamentals-concept-variables'], false),
  (46, 'fullstack-javascript-fundamentals-concept-scope', array['fullstack-javascript-fundamentals-concept-functions'], false),
  (47, 'fullstack-javascript-fundamentals-concept-arrays', array['fullstack-javascript-fundamentals-concept-variables'], false),
  (48, 'fullstack-javascript-fundamentals-concept-objects', array['fullstack-javascript-fundamentals-concept-variables'], false),
  (49, 'fullstack-javascript-fundamentals-concept-array-methods', array['fullstack-javascript-fundamentals-concept-arrays', 'fullstack-javascript-fundamentals-concept-functions'], false),
  (50, 'fullstack-javascript-fundamentals-exercise-implement-array-filtering-and-sorting', array['fullstack-javascript-fundamentals-concept-array-methods', 'fullstack-javascript-fundamentals-concept-conditional-statements'], false),
  (51, 'fullstack-javascript-fundamentals-concept-destructuring', array['fullstack-javascript-fundamentals-concept-arrays', 'fullstack-javascript-fundamentals-concept-objects'], false),
  (52, 'fullstack-javascript-fundamentals-concept-error-handling-basics', array['fullstack-javascript-fundamentals-concept-functions'], false),
  (53, 'fullstack-javascript-fundamentals-concept-es-modules', array['fullstack-javascript-fundamentals-concept-functions'], false),
  (54, 'fullstack-advanced-javascript-concept-closures', array['fullstack-javascript-fundamentals-concept-scope'], false),
  (55, 'fullstack-advanced-javascript-concept-immutability', array['fullstack-javascript-fundamentals-concept-arrays', 'fullstack-javascript-fundamentals-concept-objects'], false),
  (56, 'fullstack-dom-and-browser-apis-concept-document-object-model', array['fullstack-html-concept-html-document-structure', 'fullstack-javascript-fundamentals-concept-introduction-to-javascript'], false),
  (57, 'fullstack-dom-and-browser-apis-concept-selecting-elements', array['fullstack-dom-and-browser-apis-concept-document-object-model', 'fullstack-css-concept-element-class-and-id-selectors'], false),
  (58, 'fullstack-dom-and-browser-apis-concept-updating-elements', array['fullstack-dom-and-browser-apis-concept-selecting-elements'], false),
  (59, 'fullstack-dom-and-browser-apis-concept-event-listeners', array['fullstack-dom-and-browser-apis-concept-selecting-elements', 'fullstack-javascript-fundamentals-concept-functions'], false),
  (60, 'fullstack-dom-and-browser-apis-concept-form-events', array['fullstack-html-concept-native-form-validation', 'fullstack-dom-and-browser-apis-concept-event-listeners'], false),
  (61, 'fullstack-dom-and-browser-apis-concept-formdata-api', array['fullstack-dom-and-browser-apis-concept-form-events'], false),
  (62, 'fullstack-dom-and-browser-apis-exercise-build-a-form-validation-system', array['fullstack-dom-and-browser-apis-concept-formdata-api', 'fullstack-dom-and-browser-apis-concept-updating-elements', 'fullstack-javascript-fundamentals-concept-conditional-statements'], false),
  (63, 'fullstack-asynchronous-javascript-concept-promises', array['fullstack-javascript-fundamentals-concept-functions', 'fullstack-javascript-fundamentals-concept-error-handling-basics'], false),
  (64, 'fullstack-asynchronous-javascript-concept-async-and-await', array['fullstack-asynchronous-javascript-concept-promises'], false),
  (65, 'fullstack-asynchronous-javascript-concept-error-handling-with-async-functions', array['fullstack-asynchronous-javascript-concept-async-and-await', 'fullstack-javascript-fundamentals-concept-error-handling-basics'], false),
  (66, 'fullstack-asynchronous-javascript-concept-fetch-api', array['fullstack-asynchronous-javascript-concept-async-and-await', 'fullstack-internet-and-web-fundamentals-concept-request-response-lifecycle'], false),
  (67, 'fullstack-browser-internals-concept-same-origin-policy', array['fullstack-internet-and-web-fundamentals-concept-request-response-lifecycle'], false),
  (68, 'fullstack-browser-internals-concept-cors', array['fullstack-browser-internals-concept-same-origin-policy', 'fullstack-asynchronous-javascript-concept-fetch-api'], false),
  (69, 'fullstack-asynchronous-javascript-exercise-implement-loading-error-and-empty-states', array['fullstack-asynchronous-javascript-concept-fetch-api', 'fullstack-asynchronous-javascript-concept-error-handling-with-async-functions', 'fullstack-dom-and-browser-apis-concept-updating-elements'], false),
  (70, 'fullstack-package-managers-and-build-tools-concept-package-json', array['fullstack-javascript-fundamentals-concept-es-modules'], false),
  (71, 'fullstack-package-managers-and-build-tools-concept-npm', array['fullstack-package-managers-and-build-tools-concept-package-json'], false),
  (72, 'fullstack-package-managers-and-build-tools-concept-lockfiles', array['fullstack-package-managers-and-build-tools-concept-npm'], false),
  (73, 'fullstack-package-managers-and-build-tools-concept-npm-scripts', array['fullstack-package-managers-and-build-tools-concept-package-json', 'fullstack-package-managers-and-build-tools-concept-npm'], false),
  (74, 'fullstack-package-managers-and-build-tools-exercise-set-up-a-vite-project', array['fullstack-package-managers-and-build-tools-concept-npm-scripts', 'fullstack-javascript-fundamentals-concept-es-modules'], false),
  (75, 'fullstack-typescript-concept-type-annotations', array['fullstack-javascript-fundamentals-concept-primitive-data-types'], false),
  (76, 'fullstack-typescript-concept-object-types', array['fullstack-typescript-concept-type-annotations', 'fullstack-javascript-fundamentals-concept-objects'], false),
  (77, 'fullstack-typescript-concept-function-types', array['fullstack-typescript-concept-type-annotations', 'fullstack-javascript-fundamentals-concept-functions'], false),
  (78, 'fullstack-typescript-concept-union-types', array['fullstack-typescript-concept-type-annotations'], false),
  (79, 'fullstack-typescript-concept-type-narrowing', array['fullstack-typescript-concept-union-types', 'fullstack-javascript-fundamentals-concept-conditional-statements'], false),
  (80, 'fullstack-typescript-exercise-define-types-for-api-responses', array['fullstack-typescript-concept-object-types', 'fullstack-typescript-concept-function-types', 'fullstack-asynchronous-javascript-concept-fetch-api', 'fullstack-typescript-concept-type-narrowing'], false),
  (81, 'fullstack-node-js-concept-introduction-to-node-js', array['fullstack-javascript-fundamentals-concept-introduction-to-javascript'], false),
  (82, 'fullstack-node-js-concept-environment-variables', array['fullstack-node-js-concept-introduction-to-node-js'], false),
  (83, 'fullstack-http-and-web-servers-concept-http-methods', array['fullstack-internet-and-web-fundamentals-concept-http-and-https-fundamentals'], false),
  (84, 'fullstack-http-and-web-servers-concept-http-headers', array['fullstack-internet-and-web-fundamentals-concept-request-response-lifecycle'], false),
  (85, 'fullstack-http-and-web-servers-concept-http-status-codes', array['fullstack-internet-and-web-fundamentals-concept-request-response-lifecycle'], false),
  (86, 'fullstack-node-js-exercise-create-an-http-server-without-express', array['fullstack-node-js-concept-introduction-to-node-js', 'fullstack-http-and-web-servers-concept-http-methods', 'fullstack-http-and-web-servers-concept-http-status-codes'], false),
  (87, 'fullstack-express-js-concept-creating-an-express-server', array['fullstack-node-js-exercise-create-an-http-server-without-express', 'fullstack-package-managers-and-build-tools-concept-npm'], false),
  (88, 'fullstack-express-js-concept-routing', array['fullstack-express-js-concept-creating-an-express-server', 'fullstack-http-and-web-servers-concept-http-methods'], false),
  (89, 'fullstack-express-js-concept-middleware', array['fullstack-express-js-concept-routing'], false),
  (90, 'fullstack-express-js-concept-json-body-parsing', array['fullstack-express-js-concept-middleware', 'fullstack-http-and-web-servers-concept-http-headers'], false),
  (91, 'fullstack-rest-api-design-concept-resources-and-representations', array['fullstack-express-js-concept-routing'], false),
  (92, 'fullstack-rest-api-design-concept-http-methods-and-crud', array['fullstack-rest-api-design-concept-resources-and-representations', 'fullstack-http-and-web-servers-concept-http-methods'], false),
  (93, 'fullstack-rest-api-design-concept-request-and-response-contracts', array['fullstack-rest-api-design-concept-http-methods-and-crud', 'fullstack-http-and-web-servers-concept-http-status-codes', 'fullstack-typescript-concept-object-types'], false),
  (94, 'fullstack-validation-and-error-handling-concept-server-side-validation', array['fullstack-express-js-concept-json-body-parsing', 'fullstack-rest-api-design-concept-request-and-response-contracts', 'fullstack-html-concept-native-form-validation'], false),
  (95, 'fullstack-validation-and-error-handling-concept-schema-validation', array['fullstack-validation-and-error-handling-concept-server-side-validation'], false),
  (96, 'fullstack-validation-and-error-handling-exercise-implement-reusable-validation-middleware', array['fullstack-validation-and-error-handling-concept-schema-validation', 'fullstack-express-js-concept-middleware'], false),
  (97, 'fullstack-validation-and-error-handling-concept-http-error-mapping', array['fullstack-http-and-web-servers-concept-http-status-codes', 'fullstack-javascript-fundamentals-concept-error-handling-basics'], false),
  (98, 'fullstack-validation-and-error-handling-exercise-build-a-global-error-handler', array['fullstack-validation-and-error-handling-concept-http-error-mapping', 'fullstack-express-js-concept-middleware', 'fullstack-asynchronous-javascript-concept-error-handling-with-async-functions'], false),
  (99, 'fullstack-rest-api-design-exercise-implement-crud-endpoints', array['fullstack-rest-api-design-concept-request-and-response-contracts', 'fullstack-validation-and-error-handling-exercise-implement-reusable-validation-middleware', 'fullstack-validation-and-error-handling-exercise-build-a-global-error-handler'], false),
  (100, 'fullstack-rest-api-design-concept-pagination', array['fullstack-rest-api-design-concept-request-and-response-contracts'], false),
  (101, 'fullstack-rest-api-design-exercise-implement-offset-pagination', array['fullstack-rest-api-design-concept-pagination', 'fullstack-rest-api-design-exercise-implement-crud-endpoints'], false),
  (102, 'dbms-relational-model-what-is-the-relational-model', '{}', true),
  (103, 'fullstack-sql-and-postgresql-concept-tables-and-columns', array['dbms-relational-model-what-is-the-relational-model'], false),
  (104, 'fullstack-sql-and-postgresql-concept-primary-and-foreign-keys', array['fullstack-sql-and-postgresql-concept-tables-and-columns'], false),
  (105, 'fullstack-sql-and-postgresql-concept-constraints', array['fullstack-sql-and-postgresql-concept-primary-and-foreign-keys'], false),
  (106, 'fullstack-sql-and-postgresql-concept-relationships', array['fullstack-sql-and-postgresql-concept-primary-and-foreign-keys'], false),
  (107, 'fullstack-sql-and-postgresql-exercise-design-a-user-and-profile-schema', array['fullstack-sql-and-postgresql-concept-relationships', 'fullstack-sql-and-postgresql-concept-constraints'], false),
  (108, 'fullstack-sql-and-postgresql-concept-crud-queries', array['fullstack-sql-and-postgresql-concept-tables-and-columns'], false),
  (109, 'fullstack-sql-and-postgresql-concept-joins', array['fullstack-sql-and-postgresql-concept-relationships', 'fullstack-sql-and-postgresql-concept-crud-queries'], false),
  (110, 'fullstack-sql-and-postgresql-concept-transactions', array['fullstack-sql-and-postgresql-concept-crud-queries', 'fullstack-sql-and-postgresql-concept-constraints'], false),
  (111, 'dbms-indexing-and-hashing-why-indexing-improves-query-performance', '{}', true),
  (112, 'fullstack-sql-and-postgresql-concept-indexes', array['fullstack-sql-and-postgresql-concept-crud-queries', 'dbms-indexing-and-hashing-why-indexing-improves-query-performance'], false),
  (113, 'fullstack-sql-and-postgresql-concept-postgresql-with-node-js', array['fullstack-node-js-concept-introduction-to-node-js', 'fullstack-sql-and-postgresql-concept-crud-queries', 'fullstack-node-js-concept-environment-variables'], false),
  (114, 'fullstack-sql-and-postgresql-concept-parameterized-queries', array['fullstack-sql-and-postgresql-concept-postgresql-with-node-js', 'fullstack-validation-and-error-handling-concept-server-side-validation'], false),
  (115, 'fullstack-sql-and-postgresql-exercise-implement-database-migrations', array['fullstack-sql-and-postgresql-exercise-design-a-user-and-profile-schema', 'fullstack-sql-and-postgresql-concept-postgresql-with-node-js'], false),
  (116, 'fullstack-express-js-exercise-connect-express-to-postgresql', array['fullstack-sql-and-postgresql-concept-parameterized-queries', 'fullstack-rest-api-design-exercise-implement-crud-endpoints', 'fullstack-sql-and-postgresql-exercise-implement-database-migrations'], false),
  (117, 'fullstack-react-concept-jsx', array['fullstack-package-managers-and-build-tools-exercise-set-up-a-vite-project', 'fullstack-javascript-fundamentals-concept-introduction-to-javascript'], false),
  (118, 'fullstack-react-concept-components', array['fullstack-react-concept-jsx'], false),
  (119, 'fullstack-react-concept-props', array['fullstack-react-concept-components'], false),
  (120, 'fullstack-react-concept-state', array['fullstack-react-concept-props', 'fullstack-advanced-javascript-concept-immutability'], false),
  (121, 'fullstack-state-management-concept-local-state', array['fullstack-react-concept-state'], false),
  (122, 'fullstack-react-concept-list-rendering', array['fullstack-react-concept-props', 'fullstack-javascript-fundamentals-concept-arrays'], false),
  (123, 'fullstack-react-concept-keys', array['fullstack-react-concept-list-rendering'], false),
  (124, 'fullstack-react-concept-controlled-components', array['fullstack-state-management-concept-local-state', 'fullstack-html-concept-forms'], false),
  (125, 'fullstack-react-exercise-build-a-controlled-registration-form', array['fullstack-react-concept-controlled-components', 'fullstack-html-concept-native-form-validation', 'fullstack-html-concept-accessibility-fundamentals'], false),
  (126, 'fullstack-react-concept-useeffect', array['fullstack-react-concept-state', 'fullstack-asynchronous-javascript-concept-async-and-await'], false),
  (127, 'fullstack-react-concept-effect-dependencies', array['fullstack-react-concept-useeffect', 'fullstack-advanced-javascript-concept-closures'], false),
  (128, 'fullstack-react-concept-effect-cleanup', array['fullstack-react-concept-effect-dependencies'], false),
  (129, 'fullstack-react-concept-loading-error-and-empty-states', array['fullstack-react-concept-state', 'fullstack-asynchronous-javascript-exercise-implement-loading-error-and-empty-states'], false),
  (130, 'fullstack-react-exercise-fetch-and-display-api-data', array['fullstack-react-concept-effect-cleanup', 'fullstack-react-concept-loading-error-and-empty-states', 'fullstack-react-concept-keys', 'fullstack-rest-api-design-exercise-implement-offset-pagination'], false),
  (131, 'fullstack-react-exercise-implement-client-side-routing', array['fullstack-react-concept-components', 'fullstack-html-concept-links-and-navigation', 'fullstack-package-managers-and-build-tools-concept-npm'], false),
  (132, 'fullstack-authentication-and-authorization-concept-authentication-vs-authorization', array['fullstack-express-js-concept-routing'], false),
  (133, 'fullstack-authentication-and-authorization-concept-password-hashing-with-established-libraries', array['fullstack-authentication-and-authorization-concept-authentication-vs-authorization'], false),
  (134, 'fullstack-authentication-and-authorization-concept-session-based-authentication', array['fullstack-authentication-and-authorization-concept-authentication-vs-authorization', 'fullstack-internet-and-web-fundamentals-concept-request-response-lifecycle'], false),
  (135, 'fullstack-authentication-and-authorization-concept-secure-httponly-and-samesite-cookies', array['fullstack-authentication-and-authorization-concept-session-based-authentication', 'fullstack-http-and-web-servers-concept-http-headers'], false),
  (136, 'fullstack-authentication-and-authorization-exercise-build-a-registration-api', array['fullstack-authentication-and-authorization-concept-password-hashing-with-established-libraries', 'fullstack-validation-and-error-handling-exercise-implement-reusable-validation-middleware', 'fullstack-express-js-exercise-connect-express-to-postgresql'], false),
  (137, 'fullstack-authentication-and-authorization-exercise-build-a-login-and-logout-api', array['fullstack-authentication-and-authorization-exercise-build-a-registration-api', 'fullstack-authentication-and-authorization-concept-session-based-authentication', 'fullstack-authentication-and-authorization-concept-secure-httponly-and-samesite-cookies'], false),
  (138, 'fullstack-authentication-and-authorization-concept-resource-ownership', array['fullstack-authentication-and-authorization-concept-authentication-vs-authorization', 'fullstack-sql-and-postgresql-concept-relationships'], false),
  (139, 'fullstack-web-security-exercise-implement-server-side-ownership-checks', array['fullstack-authentication-and-authorization-exercise-build-a-login-and-logout-api', 'fullstack-authentication-and-authorization-concept-resource-ownership', 'fullstack-express-js-exercise-connect-express-to-postgresql'], false),
  (140, 'fullstack-web-security-concept-cross-site-request-forgery-protection', array['fullstack-authentication-and-authorization-concept-secure-httponly-and-samesite-cookies', 'fullstack-browser-internals-concept-same-origin-policy'], false),
  (141, 'fullstack-web-security-exercise-configure-trusted-cors-origins', array['fullstack-browser-internals-concept-cors', 'fullstack-express-js-concept-middleware'], false),
  (142, 'fullstack-web-security-concept-secrets-management', array['fullstack-node-js-concept-environment-variables'], false),
  (143, 'fullstack-software-testing-concept-assertions', array['fullstack-javascript-fundamentals-concept-functions'], false),
  (144, 'fullstack-software-testing-exercise-write-unit-tests-for-utility-functions', array['fullstack-software-testing-concept-assertions', 'fullstack-javascript-fundamentals-concept-es-modules'], false),
  (145, 'fullstack-software-testing-concept-integration-testing', array['fullstack-software-testing-exercise-write-unit-tests-for-utility-functions'], false),
  (146, 'fullstack-software-testing-exercise-test-an-express-api-using-supertest', array['fullstack-software-testing-concept-integration-testing', 'fullstack-rest-api-design-exercise-implement-crud-endpoints'], false),
  (147, 'fullstack-software-testing-exercise-test-authentication-and-authorization', array['fullstack-software-testing-exercise-test-an-express-api-using-supertest', 'fullstack-web-security-exercise-implement-server-side-ownership-checks'], false),
  (148, 'fullstack-software-testing-exercise-test-a-react-component', array['fullstack-software-testing-exercise-write-unit-tests-for-utility-functions', 'fullstack-react-concept-components'], false),
  (149, 'fullstack-software-testing-exercise-test-a-form-submission', array['fullstack-software-testing-exercise-test-a-react-component', 'fullstack-react-exercise-build-a-controlled-registration-form'], false),
  (150, 'fullstack-software-testing-exercise-write-end-to-end-login-tests', array['fullstack-software-testing-exercise-test-authentication-and-authorization', 'fullstack-react-exercise-implement-client-side-routing', 'fullstack-html-exercise-build-an-accessible-login-form'], false),
  (151, 'fullstack-devops-and-deployment-concept-development-staging-and-production-environments', array['fullstack-node-js-concept-environment-variables'], false),
  (152, 'fullstack-devops-and-deployment-concept-configuration-and-secrets', array['fullstack-devops-and-deployment-concept-development-staging-and-production-environments', 'fullstack-web-security-concept-secrets-management'], false),
  (153, 'fullstack-devops-and-deployment-concept-ci-cd-fundamentals', array['fullstack-git-and-github-exercise-create-a-pull-request', 'fullstack-package-managers-and-build-tools-concept-npm-scripts'], false),
  (154, 'fullstack-devops-and-deployment-exercise-automate-tests-before-deployment', array['fullstack-devops-and-deployment-concept-ci-cd-fundamentals', 'fullstack-software-testing-exercise-test-an-express-api-using-supertest', 'fullstack-software-testing-exercise-test-a-form-submission'], false),
  (155, 'fullstack-devops-and-deployment-exercise-deploy-a-backend-api', array['fullstack-devops-and-deployment-exercise-automate-tests-before-deployment', 'fullstack-devops-and-deployment-concept-configuration-and-secrets', 'fullstack-express-js-exercise-connect-express-to-postgresql'], false),
  (156, 'fullstack-devops-and-deployment-exercise-connect-a-deployed-api-to-a-managed-database', array['fullstack-devops-and-deployment-exercise-deploy-a-backend-api', 'fullstack-sql-and-postgresql-exercise-implement-database-migrations'], false),
  (157, 'fullstack-devops-and-deployment-exercise-deploy-a-frontend-application', array['fullstack-devops-and-deployment-exercise-automate-tests-before-deployment', 'fullstack-package-managers-and-build-tools-exercise-set-up-a-vite-project', 'fullstack-react-exercise-fetch-and-display-api-data'], false),
  (158, 'fullstack-devops-and-deployment-exercise-implement-application-health-checks', array['fullstack-devops-and-deployment-exercise-deploy-a-backend-api', 'fullstack-http-and-web-servers-concept-http-status-codes'], false),
  (159, 'fullstack-devops-and-deployment-exercise-add-structured-production-logs', array['fullstack-devops-and-deployment-exercise-deploy-a-backend-api', 'fullstack-validation-and-error-handling-exercise-build-a-global-error-handler'], false),
  (160, 'fullstack-full-stack-interview-questions-concept-end-to-end-application-architecture', array['fullstack-express-js-exercise-connect-express-to-postgresql', 'fullstack-react-exercise-fetch-and-display-api-data', 'fullstack-devops-and-deployment-exercise-connect-a-deployed-api-to-a-managed-database', 'fullstack-devops-and-deployment-exercise-deploy-a-frontend-application'], false),
  (161, 'fullstack-full-stack-interview-questions-exercise-build-a-todo-application-with-authentication', array['fullstack-full-stack-interview-questions-concept-end-to-end-application-architecture', 'fullstack-authentication-and-authorization-exercise-build-a-login-and-logout-api', 'fullstack-web-security-exercise-implement-server-side-ownership-checks', 'fullstack-web-security-concept-cross-site-request-forgery-protection', 'fullstack-web-security-exercise-configure-trusted-cors-origins', 'fullstack-software-testing-exercise-write-end-to-end-login-tests'], false),
  (162, 'fullstack-full-stack-interview-questions-concept-technical-project-walkthroughs', array['fullstack-full-stack-interview-questions-exercise-build-a-todo-application-with-authentication', 'fullstack-devops-and-deployment-exercise-implement-application-health-checks', 'fullstack-devops-and-deployment-exercise-add-structured-production-logs'], false);

create table public.daily_full_stack_extras (
  user_id uuid not null,
  plan_date date not null,
  position integer not null check (position > 0),
  batch_start integer not null check (batch_start between 1 and position),
  topic_id text not null,
  time_zone text not null,
  primary key (user_id, plan_date, topic_id),
  unique (user_id, plan_date, position),
  foreign key (user_id, plan_date) references public.daily_plans(user_id, plan_date) on delete cascade
);

alter table public.daily_full_stack_extras enable row level security;
revoke all on public.daily_full_stack_extras from public, anon, authenticated;
grant select on public.daily_full_stack_extras to authenticated;

create policy "Read own Full-Stack extras"
  on public.daily_full_stack_extras for select to authenticated
  using ((select auth.uid()) = user_id);

create function public.read_daily_full_stack_extras(p_dates date[])
returns table (plan_date date, topic_id text, batch_start integer, completed_at timestamptz, completed_on date)
language sql stable
set search_path = ''
as $$
  select extras.plan_date, extras.topic_id, extras.batch_start, completion.completed_at,
    (completion.completed_at at time zone extras.time_zone)::date
  from public.daily_full_stack_extras as extras
  left join public.topic_completions as completion
    on completion.user_id = extras.user_id and completion.topic_id = extras.topic_id
  where extras.user_id = (select auth.uid()) and extras.plan_date = any(p_dates)
  order by extras.plan_date, extras.position;
$$;

create function public.fetch_daily_full_stack_extras(p_plan_date date, p_expected_count integer, p_time_zone text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  account_id uuid := auth.uid();
  plan public.daily_plans%rowtype;
  checked_topics text[];
  checklist_ids text[];
  existing_ids text[];
  news_read boolean;
  latest_batch integer;
  candidate record;
  count_before integer;
  added integer := 0;
begin
  if account_id is null then
    raise exception 'Sign in to fetch extras' using errcode = '42501';
  end if;
  if p_plan_date is null or p_expected_count is null or p_expected_count < 0 or p_time_zone is null
    or p_plan_date <> (statement_timestamp() at time zone p_time_zone)::date then
    raise exception 'Extras require the current local date' using errcode = '22023';
  end if;

  -- Serialize requests for this account and date without altering the required checklist.
  select * into plan from public.daily_plans
    where user_id = account_id and plan_date = p_plan_date
    for update;
  if not found then
    raise exception 'No daily checklist' using errcode = '22023';
  end if;

  select coalesce(array_agg(topic_id), '{}') into checked_topics
    from public.topic_completions where user_id = account_id;
  select coalesce(array_agg(topic_id order by position), '{}'), max(batch_start) into existing_ids, latest_batch
    from public.daily_full_stack_extras where user_id = account_id and plan_date = p_plan_date;
  count_before := cardinality(existing_ids);

  -- A stale click gets the current list on reload, even if that batch is already checked.
  if count_before <> p_expected_count or exists (
    select 1 from public.daily_full_stack_extras
    where user_id = account_id and plan_date = p_plan_date and batch_start = latest_batch
      and not topic_id = any(checked_topics)
  ) then return; end if;

  if not plan.news_omitted then
    select is_read into news_read from public.daily_tech_news
      where user_id = account_id and news_date = p_plan_date;
  end if;

  if (news_read is null and not exists (
      select 1 from jsonb_array_elements(plan.tasks) as task(entry)
        where entry->'required' is distinct from 'false'::jsonb
    )) or news_read is false or exists (
      select 1 from jsonb_array_elements(plan.tasks) as task(entry)
      where entry->'required' is distinct from 'false'::jsonb
        and (case when entry->'task'->>'topicId' is not null
          then entry->'task'->>'topicId' = any(checked_topics)
          else exists (
            select 1 from public.daily_task_completions as done
            where done.user_id = account_id and done.plan_date = p_plan_date
              and done.slot = entry->>'slot' and done.task_id = entry->'task'->>'id'
          )
        end) is not true
    ) then
    raise exception 'Finish the required checklist first' using errcode = '22023';
  end if;

  -- Older checklists can store entries with only a task ID. Exclude both forms.
  select coalesce(array_agg(coalesce(entry->'task'->>'topicId', entry->'task'->>'id')), '{}')
    into checklist_ids
    from jsonb_array_elements(plan.tasks) as task(entry)
    where coalesce(entry->'task'->>'topicId', entry->'task'->>'id') is not null;

  for candidate in
    select topic_id, prerequisites from public.full_stack_extra_steps
      where not prerequisite_only
        and not topic_id = any(checked_topics || checklist_ids || existing_ids)
      order by position
  loop
    exit when not candidate.prerequisites <@ checked_topics;
    added := added + 1;
    insert into public.daily_full_stack_extras (user_id, plan_date, position, batch_start, topic_id, time_zone)
    values (account_id, p_plan_date, count_before + added, count_before + 1, candidate.topic_id, p_time_zone);
    exit when added = 4;
  end loop;
end;
$$;

revoke all on function public.read_daily_full_stack_extras(date[]) from public, anon, authenticated;
grant execute on function public.read_daily_full_stack_extras(date[]) to authenticated;

revoke all on function public.fetch_daily_full_stack_extras(date, integer, text) from public, anon, authenticated;
grant execute on function public.fetch_daily_full_stack_extras(date, integer, text) to authenticated;

commit;
