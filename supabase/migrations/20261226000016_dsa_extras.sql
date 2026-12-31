begin;

-- Keep storage and assignment IDs shared so Return can compact both tracks' positions.
alter table public.daily_full_stack_extras
  add column track text not null default 'full-stack' check (track in ('full-stack', 'dsa'));

create table public.dsa_extra_units (
  unit_order integer primary key,
  prerequisites integer[] not null,
  topic_ids text[] not null
);
alter table public.dsa_extra_units enable row level security;
revoke all on public.dsa_extra_units from public, anon, authenticated, service_role;

-- Snapshot of data/dsa-practice-roadmap.json. The catalog parity test checks this against Today.
insert into public.dsa_extra_units (unit_order, prerequisites, topic_ids)
select "order", prerequisites, "topicIds" from jsonb_to_recordset($roadmap$
[
  {"order": 1, "prerequisites": [], "topicIds": ["dsa-programming-fundamentals-concept-variables-and-constants", "dsa-programming-fundamentals-concept-primitive-and-non-primitive-data-types", "dsa-programming-fundamentals-concept-type-conversion-and-type-casting", "dsa-programming-fundamentals-concept-arithmetic-and-logical-operators", "dsa-programming-fundamentals-concept-conditional-statements", "dsa-programming-fundamentals-concept-loops-and-nested-loops", "dsa-programming-fundamentals-concept-functions-and-parameters", "dsa-programming-fundamentals-concept-return-values", "dsa-programming-fundamentals-concept-variable-scope", "dsa-programming-fundamentals-concept-pass-by-value-vs-pass-by-reference", "dsa-programming-fundamentals-concept-references-and-pointers", "dsa-programming-fundamentals-concept-input-and-output-handling", "dsa-programming-fundamentals-pattern-breaking-problems-into-smaller-steps", "dsa-programming-fundamentals-pattern-dry-running-code", "dsa-programming-fundamentals-pattern-input-process-output-approach", "dsa-programming-fundamentals-pattern-simulation", "dsa-programming-fundamentals-pattern-maintaining-running-variables"]},
  {"order": 2, "prerequisites": [1], "topicIds": ["dsa-time-and-space-complexity-concept-what-is-algorithmic-complexity", "dsa-time-and-space-complexity-concept-time-complexity", "dsa-time-and-space-complexity-concept-space-complexity", "dsa-time-and-space-complexity-concept-auxiliary-space", "dsa-time-and-space-complexity-concept-input-space-vs-auxiliary-space", "dsa-time-and-space-complexity-concept-asymptotic-analysis", "dsa-time-and-space-complexity-concept-big-o-notation", "dsa-time-and-space-complexity-concept-big-omega-notation", "dsa-time-and-space-complexity-concept-big-theta-notation", "dsa-time-and-space-complexity-concept-best-average-and-worst-case", "dsa-time-and-space-complexity-concept-constant-time-complexity", "dsa-time-and-space-complexity-concept-linear-time-complexity", "dsa-time-and-space-complexity-concept-quadratic-time-complexity", "dsa-time-and-space-complexity-concept-cubic-time-complexity", "dsa-time-and-space-complexity-concept-exponential-time-complexity", "dsa-time-and-space-complexity-concept-factorial-time-complexity", "dsa-time-and-space-complexity-concept-time-space-trade-offs", "dsa-time-and-space-complexity-concept-complexity-of-common-data-structure-operations", "dsa-time-and-space-complexity-pattern-analyzing-single-loops", "dsa-time-and-space-complexity-pattern-analyzing-nested-loops", "dsa-time-and-space-complexity-pattern-analyzing-logarithmic-loops", "dsa-time-and-space-complexity-pattern-analyzing-consecutive-loops", "dsa-time-and-space-complexity-pattern-identifying-dominant-terms", "dsa-time-and-space-complexity-pattern-estimating-complexity-from-constraints", "dsa-time-and-space-complexity-pattern-comparing-brute-force-and-optimized-solutions", "dsa-time-and-space-complexity-pattern-trading-memory-for-faster-execution"]},
  {"order": 3, "prerequisites": [1, 2], "topicIds": ["dsa-arrays-concept-array-fundamentals", "dsa-arrays-concept-contiguous-memory-allocation", "dsa-arrays-concept-array-indexing", "dsa-arrays-concept-static-vs-dynamic-arrays", "dsa-arrays-concept-one-dimensional-arrays", "dsa-arrays-concept-array-traversal", "dsa-arrays-concept-array-searching", "dsa-arrays-concept-array-operation-complexities", "dsa-arrays-pattern-linear-traversal"]},
  {"order": 4, "prerequisites": [1, 2], "topicIds": ["dsa-strings-concept-string-fundamentals", "dsa-strings-concept-string-representation", "dsa-strings-concept-character-encoding", "dsa-strings-concept-ascii-and-unicode-basics", "dsa-strings-concept-mutable-vs-immutable-strings", "dsa-strings-concept-string-traversal", "dsa-strings-concept-string-concatenation", "dsa-strings-concept-string-comparison", "dsa-strings-concept-lexicographical-ordering", "dsa-strings-concept-string-builders", "dsa-strings-concept-string-operation-complexities", "dsa-strings-pattern-run-length-encoding", "dsa-strings-pattern-string-construction"]},
  {"order": 5, "prerequisites": [1], "topicIds": ["dsa-mathematics-concept-number-systems", "dsa-mathematics-concept-decimal-and-binary-conversion", "dsa-mathematics-concept-digit-extraction", "dsa-mathematics-concept-arithmetic-progression", "dsa-mathematics-concept-logarithms", "dsa-mathematics-concept-perfect-squares", "dsa-mathematics-pattern-repeated-division-and-modulo", "dsa-mathematics-pattern-reverse-number-pattern", "dsa-mathematics-pattern-counting-digits"]},
  {"order": 6, "prerequisites": [1, 4, 5], "topicIds": ["dsa-programming-fundamentals-concept-mutable-vs-immutable-data", "dsa-programming-fundamentals-concept-integer-overflow-and-underflow", "dsa-programming-fundamentals-concept-floating-point-precision", "dsa-programming-fundamentals-concept-built-in-data-structures", "dsa-programming-fundamentals-concept-standard-library-functions", "dsa-programming-fundamentals-concept-custom-comparators", "dsa-programming-fundamentals-concept-edge-cases-and-boundary-conditions", "dsa-programming-fundamentals-concept-reading-problem-statements-and-constraints", "dsa-programming-fundamentals-pattern-brute-force-approach", "dsa-programming-fundamentals-pattern-using-constraints-to-choose-an-algorithm", "dsa-programming-fundamentals-pattern-handling-boundary-conditions", "dsa-programming-fundamentals-pattern-debugging-logical-errors", "dsa-programming-fundamentals-pattern-identifying-optimization-opportunities"]},
  {"order": 7, "prerequisites": [1, 2], "topicIds": ["dsa-recursion-concept-what-is-recursion", "dsa-recursion-concept-base-case", "dsa-recursion-concept-recursive-case", "dsa-recursion-concept-recursive-function-execution", "dsa-recursion-concept-call-stack", "dsa-recursion-concept-stack-overflow", "dsa-recursion-concept-direct-recursion", "dsa-recursion-concept-indirect-recursion", "dsa-recursion-concept-tail-recursion", "dsa-recursion-concept-head-recursion", "dsa-recursion-concept-linear-recursion", "dsa-recursion-concept-multiple-recursion", "dsa-recursion-concept-recursion-vs-iteration", "dsa-recursion-concept-parameterized-recursion", "dsa-recursion-concept-recursive-time-complexity", "dsa-recursion-concept-recursive-space-complexity", "dsa-recursion-pattern-trusting-the-recursive-function", "dsa-recursion-pattern-reducing-input-size", "dsa-recursion-pattern-work-before-recursive-call", "dsa-recursion-pattern-include-exclude-recursion", "dsa-recursion-pattern-recursive-array-traversal", "dsa-recursion-pattern-converting-recursion-to-iteration"]},
  {"order": 8, "prerequisites": [2, 7, 5], "topicIds": ["dsa-time-and-space-complexity-concept-logarithmic-time-complexity", "dsa-time-and-space-complexity-concept-linearithmic-time-complexity", "dsa-time-and-space-complexity-concept-amortized-analysis", "dsa-time-and-space-complexity-concept-complexity-of-recursive-functions", "dsa-time-and-space-complexity-concept-recursion-stack-space", "dsa-time-and-space-complexity-concept-recurrence-relations", "dsa-time-and-space-complexity-concept-master-theorem-basics", "dsa-time-and-space-complexity-pattern-analyzing-dependent-loops", "dsa-time-and-space-complexity-pattern-analyzing-recursive-call-trees"]},
  {"order": 9, "prerequisites": [3, 2], "topicIds": ["dsa-sorting-algorithms-concept-why-sorting-is-required", "dsa-sorting-algorithms-concept-comparison-based-sorting", "dsa-sorting-algorithms-concept-stable-vs-unstable-sorting", "dsa-sorting-algorithms-concept-in-place-vs-out-of-place-sorting", "dsa-sorting-algorithms-concept-adaptive-sorting", "dsa-sorting-algorithms-concept-bubble-sort", "dsa-sorting-algorithms-concept-selection-sort", "dsa-sorting-algorithms-concept-sorting-algorithm-complexities", "dsa-sorting-algorithms-concept-lower-bound-of-comparison-based-sorting", "dsa-sorting-algorithms-concept-custom-sorting-and-comparators", "dsa-sorting-algorithms-pattern-sorting-objects-by-multiple-properties"]},
  {"order": 10, "prerequisites": [9, 7, 8], "topicIds": ["dsa-sorting-algorithms-concept-insertion-sort", "dsa-sorting-algorithms-concept-merge-sort", "dsa-sorting-algorithms-concept-partitioning-algorithms", "dsa-sorting-algorithms-pattern-divide-and-conquer-sorting"]},
  {"order": 11, "prerequisites": [9, 3], "topicIds": ["dsa-sorting-algorithms-concept-non-comparison-based-sorting", "dsa-sorting-algorithms-concept-heap-sort", "dsa-sorting-algorithms-concept-counting-sort", "dsa-sorting-algorithms-concept-radix-sort", "dsa-sorting-algorithms-concept-bucket-sort", "dsa-sorting-algorithms-pattern-sort-and-scan"]},
  {"order": 12, "prerequisites": [3, 9], "topicIds": ["dsa-arrays-concept-array-insertion-and-deletion", "dsa-arrays-concept-array-rotation", "dsa-arrays-concept-in-place-operations", "dsa-arrays-pattern-in-place-array-modification", "dsa-arrays-pattern-reversal-algorithm", "dsa-arrays-pattern-array-rotation-using-reversal"]},
  {"order": 13, "prerequisites": [3, 2], "topicIds": ["dsa-arrays-concept-subarrays-vs-subsequences-vs-subsets", "dsa-arrays-pattern-tracking-minimum-and-maximum", "dsa-arrays-pattern-tracking-multiple-extremes", "dsa-arrays-pattern-kadanes-algorithm"]},
  {"order": 14, "prerequisites": [12, 13, 11], "topicIds": ["dsa-arrays-pattern-dutch-national-flag-algorithm", "dsa-arrays-pattern-boyer-moore-majority-vote-algorithm", "dsa-arrays-pattern-cyclic-sort-pattern", "dsa-arrays-pattern-index-marking"]},
  {"order": 15, "prerequisites": [3, 2], "topicIds": ["dsa-arrays-concept-multidimensional-arrays", "dsa-arrays-concept-matrix-representation", "dsa-arrays-pattern-matrix-traversal", "dsa-arrays-pattern-spiral-traversal", "dsa-arrays-pattern-matrix-transposition", "dsa-arrays-pattern-boundary-traversal"]},
  {"order": 16, "prerequisites": [3, 15, 2], "topicIds": ["dsa-prefix-sum-and-difference-arrays-concept-prefix-sum-fundamentals", "dsa-prefix-sum-and-difference-arrays-concept-suffix-sum", "dsa-prefix-sum-and-difference-arrays-concept-range-sum-queries", "dsa-prefix-sum-and-difference-arrays-concept-inclusive-vs-exclusive-prefix-sums", "dsa-prefix-sum-and-difference-arrays-concept-two-dimensional-prefix-sums", "dsa-prefix-sum-and-difference-arrays-concept-prefix-sum-with-hash-maps", "dsa-prefix-sum-and-difference-arrays-pattern-constant-time-range-queries", "dsa-prefix-sum-and-difference-arrays-pattern-equilibrium-index", "dsa-prefix-sum-and-difference-arrays-pattern-two-dimensional-rectangle-queries"]},
  {"order": 17, "prerequisites": [3, 4, 2], "topicIds": ["dsa-hashing-concept-what-is-hashing", "dsa-hashing-concept-hash-tables", "dsa-hashing-concept-hash-maps", "dsa-hashing-concept-hash-sets", "dsa-hashing-concept-hash-functions-for-data-structures", "dsa-hashing-concept-key-value-pairs", "dsa-hashing-concept-hash-collisions", "dsa-hashing-concept-separate-chaining", "dsa-hashing-concept-open-addressing", "dsa-hashing-concept-linear-probing", "dsa-hashing-concept-quadratic-probing", "dsa-hashing-concept-load-factor", "dsa-hashing-concept-resizing-and-rehashing", "dsa-hashing-concept-ordered-vs-unordered-maps", "dsa-hashing-concept-hash-map-vs-hash-set"]},
  {"order": 18, "prerequisites": [17, 4], "topicIds": ["dsa-hashing-concept-average-and-worst-case-complexity", "dsa-hashing-pattern-frequency-counting", "dsa-hashing-pattern-complement-lookup", "dsa-hashing-pattern-duplicate-detection", "dsa-hashing-pattern-membership-testing", "dsa-hashing-pattern-grouping-by-common-keys", "dsa-hashing-pattern-one-to-one-mapping", "dsa-hashing-pattern-index-mapping", "dsa-hashing-pattern-hash-based-counting", "dsa-hashing-pattern-canonical-representation", "dsa-hashing-pattern-hash-map-with-multiple-data-structures"]},
  {"order": 19, "prerequisites": [16, 18, 5], "topicIds": ["dsa-prefix-sum-and-difference-arrays-pattern-subarray-sum-equals-k", "dsa-prefix-sum-and-difference-arrays-pattern-prefix-sum-frequency-counting", "dsa-prefix-sum-and-difference-arrays-pattern-equal-count-transformation", "dsa-prefix-sum-and-difference-arrays-pattern-divisibility-and-remainders"]},
  {"order": 20, "prerequisites": [16, 3], "topicIds": ["dsa-prefix-sum-and-difference-arrays-concept-difference-arrays", "dsa-prefix-sum-and-difference-arrays-concept-range-update-operations", "dsa-prefix-sum-and-difference-arrays-pattern-range-addition-using-difference-arrays"]},
  {"order": 21, "prerequisites": [9, 3, 8], "topicIds": ["dsa-binary-search-concept-binary-search-fundamentals", "dsa-binary-search-concept-preconditions-for-binary-search", "dsa-binary-search-concept-iterative-binary-search", "dsa-binary-search-concept-recursive-binary-search", "dsa-binary-search-concept-search-space", "dsa-binary-search-concept-lower-bound", "dsa-binary-search-concept-upper-bound", "dsa-binary-search-concept-floor-and-ceiling", "dsa-binary-search-concept-integer-overflow-in-midpoint-calculation", "dsa-binary-search-concept-common-off-by-one-errors", "dsa-binary-search-pattern-exact-match", "dsa-binary-search-pattern-first-and-last-occurrence", "dsa-binary-search-pattern-first-true-and-last-false"]},
  {"order": 22, "prerequisites": [21, 15], "topicIds": ["dsa-binary-search-concept-binary-search-on-rotated-arrays", "dsa-binary-search-concept-binary-search-on-matrices", "dsa-binary-search-pattern-searching-rotated-sorted-arrays", "dsa-binary-search-pattern-peak-element-search", "dsa-binary-search-pattern-binary-search-in-a-sorted-matrix"]},
  {"order": 23, "prerequisites": [21, 5], "topicIds": ["dsa-binary-search-concept-binary-search-on-answers", "dsa-binary-search-concept-monotonic-predicates", "dsa-binary-search-pattern-finding-minimum-feasible-answer", "dsa-binary-search-pattern-finding-maximum-feasible-answer", "dsa-binary-search-pattern-binary-search-on-partition"]},
  {"order": 24, "prerequisites": [4, 17], "topicIds": ["dsa-strings-pattern-character-frequency-counting", "dsa-strings-pattern-anagram-detection", "dsa-strings-pattern-string-normalization", "dsa-strings-pattern-character-mapping"]},
  {"order": 25, "prerequisites": [4, 3], "topicIds": ["dsa-strings-concept-substrings-vs-subsequences", "dsa-strings-concept-palindromes", "dsa-strings-pattern-string-reversal", "dsa-strings-pattern-palindrome-checking", "dsa-strings-pattern-subsequence-matching"]},
  {"order": 26, "prerequisites": [4, 24, 12], "topicIds": ["dsa-strings-concept-anagrams", "dsa-strings-pattern-string-parsing", "dsa-strings-pattern-common-prefix-detection"]},
  {"order": 27, "prerequisites": [7, 8, 4, 3], "topicIds": ["dsa-recursion-concept-recursion-tree", "dsa-recursion-concept-functional-recursion", "dsa-recursion-pattern-work-after-recursive-call", "dsa-recursion-pattern-divide-and-conquer", "dsa-recursion-pattern-recursive-string-manipulation", "dsa-recursion-pattern-multiple-recursive-calls"]},
  {"order": 28, "prerequisites": [7, 3], "topicIds": ["dsa-backtracking-concept-what-is-backtracking", "dsa-backtracking-concept-recursion-vs-backtracking", "dsa-backtracking-concept-decision-trees", "dsa-backtracking-concept-search-space", "dsa-backtracking-concept-state-representation", "dsa-backtracking-concept-choices-and-constraints", "dsa-backtracking-concept-base-cases", "dsa-backtracking-concept-pruning", "dsa-backtracking-concept-undoing-choices", "dsa-backtracking-concept-backtracking-complexity", "dsa-backtracking-pattern-choose-explore-and-unchoose", "dsa-backtracking-pattern-subset-generation", "dsa-backtracking-pattern-combination-generation"]},
  {"order": 29, "prerequisites": [28, 9], "topicIds": ["dsa-backtracking-pattern-include-exclude-pattern", "dsa-backtracking-pattern-permutation-generation", "dsa-backtracking-pattern-handling-duplicate-choices", "dsa-backtracking-pattern-partitioning", "dsa-backtracking-pattern-early-termination"]},
  {"order": 30, "prerequisites": [28, 15], "topicIds": ["dsa-backtracking-pattern-constraint-satisfaction", "dsa-backtracking-pattern-grid-backtracking"]},
  {"order": 31, "prerequisites": [1, 3], "topicIds": ["dsa-linked-lists-concept-linked-list-fundamentals", "dsa-linked-lists-concept-node-structure", "dsa-linked-lists-concept-head-and-tail-pointers", "dsa-linked-lists-concept-singly-linked-list", "dsa-linked-lists-concept-doubly-linked-list", "dsa-linked-lists-concept-circular-linked-list", "dsa-linked-lists-concept-linked-list-traversal", "dsa-linked-lists-concept-insertion-operations", "dsa-linked-lists-concept-deletion-operations", "dsa-linked-lists-concept-searching-in-linked-lists", "dsa-linked-lists-concept-arrays-vs-linked-lists", "dsa-linked-lists-concept-linked-list-operation-complexities", "dsa-linked-lists-concept-dummy-nodes", "dsa-linked-lists-concept-memory-management-in-linked-lists", "dsa-linked-lists-pattern-floyds-cycle-detection-algorithm", "dsa-linked-lists-pattern-dummy-head-technique", "dsa-linked-lists-pattern-finding-the-middle-node"]},
  {"order": 32, "prerequisites": [31, 7], "topicIds": ["dsa-linked-lists-pattern-iterative-reversal", "dsa-linked-lists-pattern-recursive-reversal", "dsa-linked-lists-pattern-fast-and-slow-pointers", "dsa-linked-lists-pattern-pointer-rewiring"]},
  {"order": 33, "prerequisites": [31, 9], "topicIds": ["dsa-linked-lists-pattern-merging-sorted-lists", "dsa-linked-lists-pattern-splitting-linked-lists"]},
  {"order": 34, "prerequisites": [31, 32, 17], "topicIds": ["dsa-linked-lists-pattern-reversing-nodes-in-groups", "dsa-linked-lists-pattern-deep-copy-with-random-pointers"]},
  {"order": 35, "prerequisites": [5, 1], "topicIds": ["dsa-bit-manipulation-concept-binary-number-representation", "dsa-bit-manipulation-concept-signed-vs-unsigned-integers", "dsa-bit-manipulation-concept-ones-complement", "dsa-bit-manipulation-concept-twos-complement", "dsa-bit-manipulation-concept-bitwise-and", "dsa-bit-manipulation-concept-bitwise-or", "dsa-bit-manipulation-concept-bitwise-xor", "dsa-bit-manipulation-concept-bitwise-not", "dsa-bit-manipulation-concept-left-and-right-shift", "dsa-bit-manipulation-concept-arithmetic-vs-logical-right-shift", "dsa-bit-manipulation-concept-bit-masks", "dsa-bit-manipulation-concept-set-and-unset-bits", "dsa-bit-manipulation-concept-most-and-least-significant-bits", "dsa-bit-manipulation-concept-overflow-and-integer-width", "dsa-bit-manipulation-pattern-checking-odd-and-even-numbers", "dsa-bit-manipulation-pattern-checking-the-kth-bit", "dsa-bit-manipulation-pattern-setting-clearing-and-toggling-bits", "dsa-bit-manipulation-pattern-checking-powers-of-two"]},
  {"order": 36, "prerequisites": [35, 3], "topicIds": ["dsa-bit-manipulation-pattern-counting-set-bits", "dsa-bit-manipulation-pattern-brian-kernighans-algorithm", "dsa-bit-manipulation-pattern-xor-cancellation", "dsa-bit-manipulation-pattern-finding-unique-elements", "dsa-bit-manipulation-pattern-extracting-the-rightmost-set-bit", "dsa-bit-manipulation-pattern-subset-generation-using-bitmasks", "dsa-bit-manipulation-pattern-bitwise-range-operations"]},
  {"order": 37, "prerequisites": [16, 36, 17], "topicIds": ["dsa-prefix-sum-and-difference-arrays-concept-prefix-xor"]},
  {"order": 38, "prerequisites": [9, 13], "topicIds": ["dsa-greedy-algorithms-concept-greedy-algorithm-fundamentals", "dsa-greedy-algorithms-concept-greedy-choice-property", "dsa-greedy-algorithms-concept-optimal-substructure", "dsa-greedy-algorithms-concept-local-vs-global-optimum", "dsa-greedy-algorithms-concept-greedy-vs-dynamic-programming", "dsa-greedy-algorithms-concept-when-greedy-algorithms-fail", "dsa-greedy-algorithms-concept-correctness-of-greedy-algorithms", "dsa-greedy-algorithms-concept-exchange-argument", "dsa-greedy-algorithms-concept-greedy-algorithm-complexity", "dsa-greedy-algorithms-pattern-sort-and-select", "dsa-greedy-algorithms-pattern-maximum-reach-tracking", "dsa-greedy-algorithms-pattern-resource-allocation", "dsa-greedy-algorithms-pattern-greedy-partitioning", "dsa-greedy-algorithms-pattern-scheduling"]},
  {"order": 39, "prerequisites": [9, 12], "topicIds": ["dsa-intervals-concept-interval-representation", "dsa-intervals-concept-open-and-closed-intervals", "dsa-intervals-concept-overlapping-intervals", "dsa-intervals-concept-non-overlapping-intervals", "dsa-intervals-concept-interval-intersection", "dsa-intervals-concept-interval-union", "dsa-intervals-concept-sorting-by-start-and-end-times", "dsa-intervals-pattern-merge-overlapping-intervals", "dsa-intervals-pattern-insert-and-merge"]},
  {"order": 40, "prerequisites": [38, 39], "topicIds": ["dsa-greedy-algorithms-pattern-earliest-finish-time", "dsa-greedy-algorithms-pattern-minimum-cost-selection", "dsa-greedy-algorithms-pattern-two-pass-greedy"]},
  {"order": 41, "prerequisites": [39, 40], "topicIds": ["dsa-intervals-pattern-maximum-non-overlapping-intervals", "dsa-intervals-pattern-minimum-interval-removal"]},
  {"order": 42, "prerequisites": [21, 9, 25], "topicIds": ["dsa-two-pointers-concept-two-pointer-technique", "dsa-two-pointers-concept-opposite-direction-pointers", "dsa-two-pointers-concept-same-direction-pointers", "dsa-two-pointers-concept-pointer-movement-conditions", "dsa-two-pointers-concept-two-pointers-on-sorted-arrays", "dsa-two-pointers-pattern-pair-sum-in-sorted-arrays", "dsa-two-pointers-pattern-triplet-and-k-sum-problems", "dsa-two-pointers-pattern-palindrome-verification", "dsa-two-pointers-pattern-maximizing-area-between-boundaries"]},
  {"order": 43, "prerequisites": [12, 31, 32], "topicIds": ["dsa-two-pointers-concept-fast-and-slow-pointers", "dsa-two-pointers-concept-read-and-write-pointers", "dsa-two-pointers-pattern-removing-duplicates", "dsa-two-pointers-pattern-in-place-partitioning", "dsa-two-pointers-pattern-merging-sorted-sequences", "dsa-two-pointers-pattern-fast-and-slow-pointer-traversal"]},
  {"order": 44, "prerequisites": [39, 43], "topicIds": ["dsa-intervals-pattern-interval-intersection-using-two-pointers"]},
  {"order": 45, "prerequisites": [3, 16, 4], "topicIds": ["dsa-sliding-window-concept-sliding-window-fundamentals", "dsa-sliding-window-concept-fixed-size-window", "dsa-sliding-window-concept-expanding-and-shrinking-a-window", "dsa-sliding-window-concept-window-state-maintenance", "dsa-sliding-window-concept-sliding-window-vs-two-pointers", "dsa-sliding-window-pattern-maximum-sum-of-size-k"]},
  {"order": 46, "prerequisites": [45, 17, 4], "topicIds": ["dsa-sliding-window-concept-variable-size-window", "dsa-sliding-window-concept-valid-vs-invalid-windows", "dsa-sliding-window-concept-sliding-window-limitations", "dsa-sliding-window-pattern-minimum-valid-window", "dsa-sliding-window-pattern-longest-valid-window", "dsa-sliding-window-pattern-counting-valid-subarrays"]},
  {"order": 47, "prerequisites": [46, 18, 19], "topicIds": ["dsa-sliding-window-pattern-frequency-map-window", "dsa-sliding-window-pattern-at-most-k-distinct-elements", "dsa-sliding-window-pattern-exactly-k-using-at-most-k", "dsa-sliding-window-pattern-character-replacement-window", "dsa-sliding-window-pattern-sliding-window-with-hash-set"]},
  {"order": 48, "prerequisites": [3, 4], "topicIds": ["dsa-stacks-concept-stack-fundamentals", "dsa-stacks-concept-last-in-first-out-lifo", "dsa-stacks-concept-push-pop-and-peek-operations", "dsa-stacks-concept-stack-overflow-and-underflow", "dsa-stacks-concept-array-based-stack", "dsa-stacks-concept-linked-list-based-stack", "dsa-stacks-concept-call-stack", "dsa-stacks-concept-stack-operation-complexities", "dsa-stacks-pattern-balanced-parentheses", "dsa-stacks-pattern-undo-and-redo-operations", "dsa-stacks-pattern-auxiliary-stack", "dsa-stacks-pattern-stack-based-string-processing"]},
  {"order": 49, "prerequisites": [48, 7, 4], "topicIds": ["dsa-stacks-concept-infix-prefix-and-postfix-expressions", "dsa-stacks-pattern-expression-evaluation", "dsa-stacks-pattern-infix-to-postfix-conversion", "dsa-stacks-pattern-infix-to-prefix-conversion", "dsa-stacks-pattern-nested-expression-processing", "dsa-stacks-pattern-simulating-recursion"]},
  {"order": 50, "prerequisites": [48, 3], "topicIds": ["dsa-queues-and-deques-concept-queue-fundamentals", "dsa-queues-and-deques-concept-first-in-first-out-fifo", "dsa-queues-and-deques-concept-enqueue-and-dequeue", "dsa-queues-and-deques-concept-front-and-rear-pointers", "dsa-queues-and-deques-concept-array-based-queue", "dsa-queues-and-deques-concept-linked-list-based-queue", "dsa-queues-and-deques-concept-circular-queue", "dsa-queues-and-deques-concept-double-ended-queue-deque", "dsa-queues-and-deques-concept-queue-vs-stack", "dsa-queues-and-deques-concept-queue-vs-deque", "dsa-queues-and-deques-concept-queue-operation-complexities", "dsa-queues-and-deques-pattern-queue-simulation", "dsa-queues-and-deques-pattern-queue-using-two-stacks", "dsa-queues-and-deques-pattern-maintaining-recent-events", "dsa-queues-and-deques-pattern-double-ended-processing"]},
  {"order": 51, "prerequisites": [50, 3], "topicIds": ["dsa-queues-and-deques-pattern-circular-buffer", "dsa-queues-and-deques-pattern-stack-using-queues", "dsa-queues-and-deques-pattern-level-order-processing"]},
  {"order": 52, "prerequisites": [48, 13], "topicIds": ["dsa-monotonic-stacks-and-queues-concept-monotonic-data-structures", "dsa-monotonic-stacks-and-queues-concept-increasing-stack", "dsa-monotonic-stacks-and-queues-concept-decreasing-stack", "dsa-monotonic-stacks-and-queues-concept-next-greater-element", "dsa-monotonic-stacks-and-queues-concept-next-smaller-element", "dsa-monotonic-stacks-and-queues-concept-previous-greater-element", "dsa-monotonic-stacks-and-queues-concept-previous-smaller-element", "dsa-monotonic-stacks-and-queues-concept-amortized-complexity-of-monotonic-structures", "dsa-monotonic-stacks-and-queues-pattern-nearest-greater-or-smaller-element", "dsa-monotonic-stacks-and-queues-pattern-maintaining-candidate-indices", "dsa-monotonic-stacks-and-queues-pattern-stock-span-pattern"]},
  {"order": 53, "prerequisites": [50, 52, 46], "topicIds": ["dsa-monotonic-stacks-and-queues-concept-increasing-deque", "dsa-monotonic-stacks-and-queues-concept-decreasing-deque", "dsa-monotonic-stacks-and-queues-pattern-sliding-window-maximum", "dsa-monotonic-stacks-and-queues-pattern-sliding-window-minimum"]},
  {"order": 54, "prerequisites": [52, 53, 19], "topicIds": ["dsa-monotonic-stacks-and-queues-pattern-histogram-boundary-expansion", "dsa-monotonic-stacks-and-queues-pattern-contribution-technique", "dsa-monotonic-stacks-and-queues-pattern-monotonic-prefix-sum-deque"]},
  {"order": 55, "prerequisites": [7, 48], "topicIds": ["dsa-binary-trees-concept-tree-fundamentals", "dsa-binary-trees-concept-root-parent-child-and-leaf-nodes", "dsa-binary-trees-concept-ancestors-and-descendants", "dsa-binary-trees-concept-height-and-depth", "dsa-binary-trees-concept-degree-of-a-node", "dsa-binary-trees-concept-subtrees", "dsa-binary-trees-concept-binary-tree", "dsa-binary-trees-concept-full-binary-tree", "dsa-binary-trees-concept-complete-binary-tree", "dsa-binary-trees-concept-perfect-binary-tree", "dsa-binary-trees-concept-balanced-binary-tree", "dsa-binary-trees-concept-skewed-binary-tree", "dsa-binary-trees-concept-binary-tree-representation", "dsa-binary-trees-concept-preorder-traversal", "dsa-binary-trees-concept-inorder-traversal", "dsa-binary-trees-concept-postorder-traversal", "dsa-binary-trees-concept-recursive-vs-iterative-traversal", "dsa-binary-trees-concept-tree-operation-complexities", "dsa-binary-trees-pattern-recursive-depth-first-search", "dsa-binary-trees-pattern-iterative-depth-first-search", "dsa-binary-trees-pattern-breadth-first-search"]},
  {"order": 56, "prerequisites": [55, 50], "topicIds": ["dsa-binary-trees-concept-level-order-traversal", "dsa-binary-trees-pattern-level-by-level-processing", "dsa-binary-trees-pattern-top-down-recursion", "dsa-binary-trees-pattern-tree-views", "dsa-binary-trees-pattern-vertical-traversal"]},
  {"order": 57, "prerequisites": [55, 7], "topicIds": ["dsa-binary-trees-pattern-bottom-up-recursion", "dsa-binary-trees-pattern-height-and-diameter-calculation", "dsa-binary-trees-pattern-root-to-leaf-paths", "dsa-binary-trees-pattern-path-sum-problems", "dsa-binary-trees-pattern-lowest-common-ancestor"]},
  {"order": 58, "prerequisites": [55, 56, 17], "topicIds": ["dsa-binary-trees-concept-morris-traversal", "dsa-binary-trees-pattern-tree-construction", "dsa-binary-trees-pattern-tree-serialization-and-deserialization"]},
  {"order": 59, "prerequisites": [55, 21], "topicIds": ["dsa-binary-search-trees-concept-binary-search-tree-fundamentals", "dsa-binary-search-trees-concept-bst-properties", "dsa-binary-search-trees-concept-binary-tree-vs-bst", "dsa-binary-search-trees-concept-searching-in-a-bst", "dsa-binary-search-trees-concept-insertion-in-a-bst", "dsa-binary-search-trees-concept-deletion-in-a-bst", "dsa-binary-search-trees-concept-minimum-and-maximum-in-bst", "dsa-binary-search-trees-concept-inorder-predecessor-and-successor", "dsa-binary-search-trees-concept-floor-and-ceiling-in-bst", "dsa-binary-search-trees-concept-balanced-vs-unbalanced-bst", "dsa-binary-search-trees-concept-avl-tree-fundamentals", "dsa-binary-search-trees-concept-bst-operation-complexities", "dsa-binary-search-trees-pattern-ordered-tree-traversal", "dsa-binary-search-trees-pattern-range-based-validation", "dsa-binary-search-trees-pattern-inorder-sorted-sequence"]},
  {"order": 60, "prerequisites": [59, 55, 43], "topicIds": ["dsa-binary-search-trees-concept-red-black-tree-fundamentals", "dsa-binary-search-trees-pattern-bst-iterator", "dsa-binary-search-trees-pattern-finding-kth-smallest-and-largest", "dsa-binary-search-trees-pattern-lowest-common-ancestor-in-bst", "dsa-binary-search-trees-pattern-constructing-a-balanced-bst", "dsa-binary-search-trees-pattern-two-pointers-using-bst-iterators"]},
  {"order": 61, "prerequisites": [55, 3, 10], "topicIds": ["dsa-heaps-and-priority-queues-concept-heap-fundamentals", "dsa-heaps-and-priority-queues-concept-complete-binary-tree-representation", "dsa-heaps-and-priority-queues-concept-min-heap", "dsa-heaps-and-priority-queues-concept-max-heap", "dsa-heaps-and-priority-queues-concept-heap-property", "dsa-heaps-and-priority-queues-concept-array-representation-of-heap", "dsa-heaps-and-priority-queues-concept-parent-and-child-index-calculation", "dsa-heaps-and-priority-queues-concept-heap-insertion", "dsa-heaps-and-priority-queues-concept-heap-deletion", "dsa-heaps-and-priority-queues-concept-heapify", "dsa-heaps-and-priority-queues-concept-building-a-heap", "dsa-heaps-and-priority-queues-concept-heap-sort", "dsa-heaps-and-priority-queues-concept-priority-queue", "dsa-heaps-and-priority-queues-concept-heap-vs-bst", "dsa-heaps-and-priority-queues-concept-heap-operation-complexities", "dsa-heaps-and-priority-queues-pattern-top-k-elements", "dsa-heaps-and-priority-queues-pattern-kth-smallest-and-largest", "dsa-heaps-and-priority-queues-pattern-fixed-size-heap", "dsa-heaps-and-priority-queues-pattern-frequency-based-heap"]},
  {"order": 62, "prerequisites": [61, 32], "topicIds": ["dsa-heaps-and-priority-queues-concept-custom-comparators-in-heaps", "dsa-heaps-and-priority-queues-pattern-k-way-merge", "dsa-heaps-and-priority-queues-pattern-two-heaps-pattern", "dsa-heaps-and-priority-queues-pattern-running-median"]},
  {"order": 63, "prerequisites": [61, 40, 50], "topicIds": ["dsa-heaps-and-priority-queues-pattern-greedy-with-heap", "dsa-heaps-and-priority-queues-pattern-scheduling-with-priority-queues"]},
  {"order": 64, "prerequisites": [61, 42, 18, 10], "topicIds": ["dsa-sorting-algorithms-concept-quick-sort", "dsa-sorting-algorithms-pattern-sorting-before-applying-two-pointers", "dsa-sorting-algorithms-pattern-merge-based-counting", "dsa-sorting-algorithms-pattern-partition-based-selection", "dsa-sorting-algorithms-pattern-frequency-based-sorting", "dsa-sorting-algorithms-pattern-sorting-to-simplify-greedy-problems"]},
  {"order": 65, "prerequisites": [39, 41, 20, 63], "topicIds": ["dsa-intervals-concept-sweep-line-algorithm", "dsa-intervals-concept-event-based-processing", "dsa-intervals-pattern-meeting-room-allocation", "dsa-intervals-pattern-counting-simultaneous-events", "dsa-intervals-pattern-sweep-line-with-difference-events", "dsa-intervals-pattern-interval-scheduling-with-heaps"]},
  {"order": 66, "prerequisites": [38, 61], "topicIds": ["dsa-greedy-algorithms-pattern-greedy-with-priority-queues"]},
  {"order": 67, "prerequisites": [55, 50, 15, 17], "topicIds": ["dsa-graphs-concept-graph-fundamentals", "dsa-graphs-concept-vertices-and-edges", "dsa-graphs-concept-directed-vs-undirected-graphs", "dsa-graphs-concept-weighted-vs-unweighted-graphs", "dsa-graphs-concept-cyclic-vs-acyclic-graphs", "dsa-graphs-concept-connected-vs-disconnected-graphs", "dsa-graphs-concept-complete-graph", "dsa-graphs-concept-directed-acyclic-graph-dag", "dsa-graphs-concept-degree-indegree-and-outdegree", "dsa-graphs-concept-graph-representation", "dsa-graphs-concept-adjacency-matrix", "dsa-graphs-concept-adjacency-list", "dsa-graphs-concept-edge-list", "dsa-graphs-concept-breadth-first-search-bfs", "dsa-graphs-concept-depth-first-search-dfs", "dsa-graphs-concept-connected-components", "dsa-graphs-concept-graph-traversal-complexities", "dsa-graphs-pattern-graph-construction-from-input", "dsa-graphs-pattern-bfs-traversal", "dsa-graphs-pattern-recursive-dfs", "dsa-graphs-pattern-iterative-dfs", "dsa-graphs-pattern-grid-as-a-graph", "dsa-graphs-pattern-flood-fill", "dsa-graphs-pattern-multi-source-bfs", "dsa-graphs-pattern-connected-component-counting", "dsa-graphs-pattern-cycle-detection-in-undirected-graphs"]},
  {"order": 68, "prerequisites": [67], "topicIds": ["dsa-graphs-concept-paths-and-cycles", "dsa-graphs-concept-bipartite-graphs", "dsa-graphs-concept-topological-sorting", "dsa-graphs-concept-kahns-algorithm", "dsa-graphs-pattern-cycle-detection-in-directed-graphs", "dsa-graphs-pattern-graph-coloring", "dsa-graphs-pattern-bipartite-checking", "dsa-graphs-pattern-dependency-resolution", "dsa-graphs-pattern-topological-ordering", "dsa-graphs-pattern-reverse-graph-traversal"]},
  {"order": 69, "prerequisites": [67, 68], "topicIds": ["dsa-graphs-concept-strongly-connected-components", "dsa-graphs-concept-kosarajus-algorithm", "dsa-graphs-concept-tarjans-algorithm", "dsa-graphs-concept-bridges-and-articulation-points"]},
  {"order": 70, "prerequisites": [67, 50], "topicIds": ["dsa-graphs-pattern-state-space-bfs", "dsa-graphs-pattern-implicit-graph-traversal"]},
  {"order": 71, "prerequisites": [67, 68, 50], "topicIds": ["dsa-shortest-path-algorithms-concept-shortest-path-fundamentals", "dsa-shortest-path-algorithms-concept-single-source-shortest-path", "dsa-shortest-path-algorithms-concept-shortest-path-in-unweighted-graphs", "dsa-shortest-path-algorithms-concept-shortest-path-in-a-dag", "dsa-shortest-path-algorithms-concept-comparing-shortest-path-algorithms", "dsa-shortest-path-algorithms-pattern-bfs-for-minimum-steps", "dsa-shortest-path-algorithms-pattern-multi-source-shortest-path", "dsa-shortest-path-algorithms-pattern-shortest-path-with-constraints", "dsa-shortest-path-algorithms-pattern-state-augmented-shortest-path"]},
  {"order": 72, "prerequisites": [71, 61], "topicIds": ["dsa-shortest-path-algorithms-concept-edge-relaxation", "dsa-shortest-path-algorithms-concept-dijkstras-algorithm", "dsa-shortest-path-algorithms-concept-dijkstras-algorithm-with-priority-queue", "dsa-shortest-path-algorithms-concept-path-reconstruction", "dsa-shortest-path-algorithms-pattern-priority-queue-based-relaxation", "dsa-shortest-path-algorithms-pattern-minimum-effort-path", "dsa-shortest-path-algorithms-pattern-counting-shortest-paths"]},
  {"order": 73, "prerequisites": [72, 50, 68], "topicIds": ["dsa-shortest-path-algorithms-concept-all-pairs-shortest-path", "dsa-shortest-path-algorithms-concept-bellman-ford-algorithm", "dsa-shortest-path-algorithms-concept-negative-edge-weights", "dsa-shortest-path-algorithms-concept-negative-weight-cycles", "dsa-shortest-path-algorithms-concept-floyd-warshall-algorithm", "dsa-shortest-path-algorithms-concept-0-1-bfs", "dsa-shortest-path-algorithms-pattern-all-pairs-distance-computation"]},
  {"order": 74, "prerequisites": [67], "topicIds": ["dsa-disjoint-set-union-concept-disjoint-sets", "dsa-disjoint-set-union-concept-union-find-data-structure", "dsa-disjoint-set-union-concept-parent-array", "dsa-disjoint-set-union-concept-find-operation", "dsa-disjoint-set-union-concept-union-operation", "dsa-disjoint-set-union-concept-connected-components", "dsa-disjoint-set-union-concept-path-compression", "dsa-disjoint-set-union-concept-union-by-rank", "dsa-disjoint-set-union-concept-union-by-size", "dsa-disjoint-set-union-concept-amortized-time-complexity", "dsa-disjoint-set-union-concept-dsu-vs-dfs-and-bfs", "dsa-disjoint-set-union-pattern-dynamic-connectivity", "dsa-disjoint-set-union-pattern-grouping-equivalent-elements", "dsa-disjoint-set-union-pattern-grid-connectivity", "dsa-disjoint-set-union-pattern-counting-independent-components"]},
  {"order": 75, "prerequisites": [74, 18], "topicIds": ["dsa-disjoint-set-union-pattern-cycle-detection-using-dsu", "dsa-disjoint-set-union-pattern-component-size-tracking", "dsa-disjoint-set-union-pattern-merging-connected-groups"]},
  {"order": 76, "prerequisites": [74, 72, 61, 9], "topicIds": ["dsa-minimum-spanning-trees-concept-spanning-tree", "dsa-minimum-spanning-trees-concept-minimum-spanning-tree", "dsa-minimum-spanning-trees-concept-properties-of-spanning-trees", "dsa-minimum-spanning-trees-concept-minimum-spanning-forest", "dsa-minimum-spanning-trees-concept-cut-property", "dsa-minimum-spanning-trees-concept-cycle-property", "dsa-minimum-spanning-trees-concept-prims-algorithm", "dsa-minimum-spanning-trees-concept-kruskals-algorithm", "dsa-minimum-spanning-trees-concept-prims-vs-kruskals-algorithm", "dsa-minimum-spanning-trees-concept-mst-vs-shortest-path-tree", "dsa-minimum-spanning-trees-concept-role-of-dsu-in-kruskals-algorithm", "dsa-minimum-spanning-trees-concept-mst-time-complexity", "dsa-minimum-spanning-trees-pattern-connecting-components-at-minimum-cost", "dsa-minimum-spanning-trees-pattern-sorting-edges-by-weight", "dsa-minimum-spanning-trees-pattern-greedy-edge-selection", "dsa-minimum-spanning-trees-pattern-avoiding-cycles", "dsa-minimum-spanning-trees-pattern-priority-queue-based-tree-expansion", "dsa-minimum-spanning-trees-pattern-identifying-critical-edges"]},
  {"order": 77, "prerequisites": [7, 8, 3], "topicIds": ["dsa-dynamic-programming-concept-what-is-dynamic-programming", "dsa-dynamic-programming-concept-recursion-vs-dynamic-programming", "dsa-dynamic-programming-concept-overlapping-subproblems", "dsa-dynamic-programming-concept-optimal-substructure", "dsa-dynamic-programming-concept-state-definition", "dsa-dynamic-programming-concept-state-transitions", "dsa-dynamic-programming-concept-base-cases", "dsa-dynamic-programming-concept-memoization", "dsa-dynamic-programming-concept-tabulation", "dsa-dynamic-programming-concept-top-down-vs-bottom-up-dp", "dsa-dynamic-programming-concept-space-optimization", "dsa-dynamic-programming-concept-one-dimensional-dp", "dsa-dynamic-programming-concept-dp-time-and-space-complexity", "dsa-dynamic-programming-pattern-converting-recursion-to-memoization", "dsa-dynamic-programming-pattern-converting-memoization-to-tabulation", "dsa-dynamic-programming-pattern-rolling-array-optimization", "dsa-dynamic-programming-pattern-fibonacci-pattern", "dsa-dynamic-programming-pattern-take-or-skip-pattern", "dsa-dynamic-programming-pattern-counting-ways-vs-optimizing-value"]},
  {"order": 78, "prerequisites": [77, 21, 13], "topicIds": ["dsa-dynamic-programming-concept-dp-on-subsequences", "dsa-dynamic-programming-pattern-house-robber-pattern", "dsa-dynamic-programming-pattern-grid-path-counting", "dsa-dynamic-programming-pattern-palindromic-subsequence"]},
  {"order": 79, "prerequisites": [77, 15], "topicIds": ["dsa-dynamic-programming-concept-two-dimensional-dp", "dsa-dynamic-programming-concept-dp-on-grids", "dsa-dynamic-programming-pattern-minimum-and-maximum-cost-paths", "dsa-dynamic-programming-pattern-0-1-knapsack"]},
  {"order": 80, "prerequisites": [77, 78], "topicIds": ["dsa-dynamic-programming-pattern-unbounded-knapsack", "dsa-dynamic-programming-pattern-equal-partition", "dsa-dynamic-programming-pattern-coin-change"]},
  {"order": 81, "prerequisites": [77, 80], "topicIds": ["dsa-dynamic-programming-pattern-subset-sum", "dsa-dynamic-programming-pattern-longest-common-subsequence"]},
  {"order": 82, "prerequisites": [77, 79, 25], "topicIds": ["dsa-dynamic-programming-concept-dp-on-strings", "dsa-dynamic-programming-concept-reconstructing-optimal-solutions", "dsa-dynamic-programming-pattern-longest-increasing-subsequence", "dsa-dynamic-programming-pattern-edit-distance", "dsa-dynamic-programming-pattern-palindromic-substring", "dsa-dynamic-programming-pattern-matrix-chain-multiplication"]},
  {"order": 83, "prerequisites": [77, 82, 25], "topicIds": ["dsa-dynamic-programming-concept-interval-dp", "dsa-dynamic-programming-pattern-string-matching-dp", "dsa-dynamic-programming-pattern-buy-and-sell-stock", "dsa-dynamic-programming-pattern-boolean-parenthesization", "dsa-dynamic-programming-pattern-tree-dp"]},
  {"order": 84, "prerequisites": [77, 78, 57], "topicIds": ["dsa-dynamic-programming-concept-dp-on-trees", "dsa-dynamic-programming-concept-dp-on-stocks", "dsa-dynamic-programming-pattern-interval-partitioning", "dsa-dynamic-programming-pattern-state-compression"]},
  {"order": 85, "prerequisites": [77, 79, 36, 5], "topicIds": ["dsa-dynamic-programming-concept-multidimensional-dp", "dsa-dynamic-programming-concept-bitmask-dp", "dsa-dynamic-programming-concept-digit-dp-fundamentals"]},
  {"order": 86, "prerequisites": [4, 17, 55], "topicIds": ["dsa-tries-concept-trie-fundamentals", "dsa-tries-concept-prefix-trees", "dsa-tries-concept-trie-node-structure", "dsa-tries-concept-insertion-in-trie", "dsa-tries-concept-searching-in-trie", "dsa-tries-concept-prefix-searching", "dsa-tries-concept-deletion-in-trie", "dsa-tries-concept-counting-words-and-prefixes", "dsa-tries-concept-trie-vs-hash-map", "dsa-tries-concept-trie-time-and-space-complexity", "dsa-tries-concept-compressed-tries", "dsa-tries-pattern-prefix-matching", "dsa-tries-pattern-dictionary-lookup", "dsa-tries-pattern-trie-with-backtracking", "dsa-tries-pattern-longest-common-prefix"]},
  {"order": 87, "prerequisites": [86, 30], "topicIds": ["dsa-tries-pattern-autocomplete", "dsa-tries-pattern-wildcard-search"]},
  {"order": 88, "prerequisites": [86, 36, 9], "topicIds": ["dsa-tries-concept-binary-tries", "dsa-tries-pattern-bitwise-trie-traversal"]},
  {"order": 89, "prerequisites": [4, 25, 7], "topicIds": ["dsa-advanced-string-algorithms-concept-naive-pattern-matching", "dsa-advanced-string-algorithms-concept-prefix-function", "dsa-advanced-string-algorithms-concept-longest-proper-prefix-and-suffix-lps", "dsa-advanced-string-algorithms-concept-knuth-morris-pratt-kmp-algorithm", "dsa-advanced-string-algorithms-concept-string-matching-algorithm-complexities", "dsa-advanced-string-algorithms-pattern-efficient-pattern-matching", "dsa-advanced-string-algorithms-pattern-prefix-suffix-matching", "dsa-advanced-string-algorithms-pattern-repeated-string-detection"]},
  {"order": 90, "prerequisites": [89, 21], "topicIds": ["dsa-advanced-string-algorithms-concept-z-algorithm", "dsa-advanced-string-algorithms-concept-z-array-construction"]},
  {"order": 91, "prerequisites": [4, 18, 16, 21], "topicIds": ["dsa-advanced-string-algorithms-concept-rabin-karp-for-string-matching", "dsa-advanced-string-algorithms-concept-rolling-hash-for-substring-matching", "dsa-advanced-string-algorithms-pattern-substring-comparison"]},
  {"order": 92, "prerequisites": [25, 83], "topicIds": ["dsa-advanced-string-algorithms-concept-manachers-algorithm", "dsa-advanced-string-algorithms-pattern-longest-palindromic-substring"]},
  {"order": 93, "prerequisites": [86, 89, 91, 92, 21], "topicIds": ["dsa-advanced-string-algorithms-concept-suffix-arrays", "dsa-advanced-string-algorithms-concept-longest-common-prefix-array", "dsa-advanced-string-algorithms-concept-suffix-tree-fundamentals", "dsa-advanced-string-algorithms-concept-aho-corasick-algorithm", "dsa-advanced-string-algorithms-pattern-lexicographical-substring-ordering", "dsa-advanced-string-algorithms-pattern-multiple-pattern-matching"]},
  {"order": 94, "prerequisites": [5, 2, 3], "topicIds": ["dsa-mathematics-concept-factors-and-multiples", "dsa-mathematics-concept-prime-numbers", "dsa-mathematics-concept-composite-numbers", "dsa-mathematics-concept-prime-factorization", "dsa-mathematics-concept-sieve-of-eratosthenes", "dsa-mathematics-pattern-divisor-enumeration-up-to-square-root", "dsa-mathematics-pattern-prime-checking", "dsa-mathematics-pattern-sieve-based-precomputation"]},
  {"order": 95, "prerequisites": [94, 5], "topicIds": ["dsa-mathematics-concept-greatest-common-divisor-gcd", "dsa-mathematics-concept-least-common-multiple-lcm", "dsa-mathematics-concept-euclidean-algorithm", "dsa-mathematics-concept-modular-arithmetic-basics", "dsa-mathematics-pattern-euclidean-gcd"]},
  {"order": 96, "prerequisites": [5, 7, 77], "topicIds": ["dsa-mathematics-concept-geometric-progression", "dsa-mathematics-concept-permutations-and-combinations", "dsa-mathematics-concept-factorials", "dsa-mathematics-concept-fibonacci-numbers", "dsa-mathematics-concept-basic-combinatorics", "dsa-mathematics-pattern-mathematical-formula-optimization", "dsa-mathematics-pattern-combinatorial-counting", "dsa-mathematics-pattern-fast-exponentiation-for-ordinary-numeric-problems"]},
  {"order": 97, "prerequisites": [60, 39, 46], "topicIds": ["dsa-advanced-data-structures-concept-balanced-search-trees", "dsa-advanced-data-structures-concept-avl-tree-rotations", "dsa-advanced-data-structures-concept-red-black-tree-properties", "dsa-advanced-data-structures-concept-ordered-sets-and-maps", "dsa-advanced-data-structures-pattern-order-statistics"]},
  {"order": 98, "prerequisites": [16, 21, 10], "topicIds": ["dsa-advanced-data-structures-concept-segment-trees", "dsa-advanced-data-structures-concept-segment-tree-construction", "dsa-advanced-data-structures-concept-range-queries", "dsa-advanced-data-structures-concept-point-updates", "dsa-advanced-data-structures-concept-lazy-propagation", "dsa-advanced-data-structures-concept-fenwick-tree-binary-indexed-tree", "dsa-advanced-data-structures-concept-segment-tree-vs-fenwick-tree", "dsa-advanced-data-structures-concept-coordinate-compression", "dsa-advanced-data-structures-pattern-dynamic-range-queries", "dsa-advanced-data-structures-pattern-range-updates", "dsa-advanced-data-structures-pattern-prefix-frequency-queries", "dsa-advanced-data-structures-pattern-coordinate-compression-with-trees"]},
  {"order": 99, "prerequisites": [98, 65, 61], "topicIds": ["dsa-advanced-data-structures-concept-sparse-tables", "dsa-advanced-data-structures-concept-square-root-decomposition", "dsa-advanced-data-structures-concept-range-minimum-queries", "dsa-advanced-data-structures-pattern-offline-query-processing", "dsa-advanced-data-structures-pattern-interval-aggregation"]},
  {"order": 100, "prerequisites": [57, 21], "topicIds": ["dsa-advanced-data-structures-concept-binary-lifting", "dsa-advanced-data-structures-concept-lowest-common-ancestor-using-binary-lifting", "dsa-advanced-data-structures-concept-persistent-data-structures-fundamentals", "dsa-advanced-data-structures-pattern-ancestor-queries"]},
  {"order": 101, "prerequisites": [13, 16, 18, 46], "topicIds": ["dsa-mixed-interview-problems-concept-understanding-interview-questions", "dsa-mixed-interview-problems-concept-clarifying-requirements", "dsa-mixed-interview-problems-concept-identifying-input-constraints", "dsa-mixed-interview-problems-concept-recognizing-hidden-edge-cases", "dsa-mixed-interview-problems-concept-explaining-brute-force-solutions", "dsa-mixed-interview-problems-concept-optimizing-solutions-incrementally", "dsa-mixed-interview-problems-concept-communicating-thought-processes", "dsa-mixed-interview-problems-concept-writing-clean-interview-code", "dsa-mixed-interview-problems-concept-analyzing-time-and-space-complexity", "dsa-mixed-interview-problems-concept-testing-solutions-manually", "dsa-mixed-interview-problems-concept-handling-follow-up-questions", "dsa-mixed-interview-problems-concept-managing-interview-time", "dsa-mixed-interview-problems-pattern-identifying-the-correct-data-structure", "dsa-mixed-interview-problems-pattern-recognizing-patterns-without-topic-hints", "dsa-mixed-interview-problems-pattern-optimizing-using-hashing", "dsa-mixed-interview-problems-pattern-trading-memory-for-performance", "dsa-mixed-interview-problems-pattern-handling-unfamiliar-problems"]},
  {"order": 102, "prerequisites": [31, 18, 68, 78, 23], "topicIds": ["dsa-mixed-interview-problems-pattern-combining-multiple-data-structures", "dsa-mixed-interview-problems-pattern-combining-multiple-algorithms", "dsa-mixed-interview-problems-pattern-choosing-between-greedy-and-dp", "dsa-mixed-interview-problems-pattern-choosing-between-bfs-and-dfs", "dsa-mixed-interview-problems-pattern-choosing-between-binary-search-and-sliding-window", "dsa-mixed-interview-problems-pattern-debugging-under-time-constraints"]}
]
$roadmap$::jsonb) as units("order" integer, prerequisites integer[], "topicIds" text[]);

create or replace function public.read_daily_full_stack_extras(p_dates date[])
returns table (plan_date date, topic_id text, batch_start integer, completed_at timestamptz,
               completed_on date, assignment_id uuid)
language sql stable
set search_path = ''
as $$
  select extras.plan_date, extras.topic_id, extras.batch_start, completion.completed_at,
    public.learning_plan_date(completion.completed_at, extras.time_zone, completion.day_start_hour), extras.assignment_id
  from public.daily_full_stack_extras as extras
  left join public.topic_completions as completion
    on completion.user_id = extras.user_id and completion.topic_id = extras.topic_id
  where extras.user_id = (select auth.uid()) and extras.plan_date = any(p_dates)
    and extras.track = 'full-stack'
  order by extras.plan_date, extras.position;
$$;

create function public.read_daily_extras(p_dates date[])
returns table (plan_date date, topic_id text, batch_start integer, completed_at timestamptz,
               completed_on date, assignment_id uuid, track text)
language sql stable
set search_path = ''
as $$
  select extras.plan_date, extras.topic_id, extras.batch_start, completion.completed_at,
    public.learning_plan_date(completion.completed_at, extras.time_zone, completion.day_start_hour), extras.assignment_id, extras.track
  from public.daily_full_stack_extras as extras
  left join public.topic_completions as completion
    on completion.user_id = extras.user_id and completion.topic_id = extras.topic_id
  where extras.user_id = (select auth.uid()) and extras.plan_date = any(p_dates)
  order by extras.plan_date, extras.position;
$$;

create function public.return_daily_extra(p_plan_date date, p_assignment_id uuid)
returns table (plan_date date, topic_id text, batch_start integer, completed_at timestamptz,
               completed_on date, assignment_id uuid, track text)
language plpgsql
set search_path = ''
as $$
begin
  perform 1 from public.return_daily_full_stack_extra(p_plan_date, p_assignment_id);
  return query select * from public.read_daily_extras(array[p_plan_date]);
end;
$$;

create function public.fetch_daily_extras(p_plan_date date, p_expected_count integer, p_time_zone text, p_track text)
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
  total_before integer;
  dsa_unit record;
  finished_dsa_units integer[] := '{}';
  next_dsa_topic text;
  added integer := 0;
begin
  if account_id is null then
    raise exception 'Sign in to fetch extras' using errcode = '42501';
  end if;
  if p_track is null or p_track not in ('full-stack', 'dsa') then
    raise exception 'Unknown extras track' using errcode = '22023';
  end if;
  if p_plan_date is null or p_expected_count is null or p_expected_count < 0 or p_time_zone is null
    or p_plan_date <> public.learning_plan_date(statement_timestamp(), p_time_zone) then
    raise exception 'Extras require the current learning day' using errcode = '22023';
  end if;

  -- Serialize requests for this account and date without altering the required checklist.
  select * into plan from public.daily_plans
    where user_id = account_id and plan_date = p_plan_date
    for update;
  if not found then
    raise exception 'No daily checklist' using errcode = '22023';
  end if;

  -- As in Return, acquire the day lock first, then the account lock.
  perform public.lock_full_stack_progress();
  select coalesce(array_agg(topic_id), '{}') into checked_topics
    from public.topic_completions where user_id = account_id;
  select count(*) into total_before
    from public.daily_full_stack_extras where user_id = account_id and plan_date = p_plan_date;
  select coalesce(array_agg(topic_id order by position), '{}'), max(batch_start) into existing_ids, latest_batch
    from public.daily_full_stack_extras where user_id = account_id and plan_date = p_plan_date and track = p_track;
  count_before := cardinality(existing_ids);

  -- A stale click gets the current list on reload, even if that batch is already checked.
  if count_before <> p_expected_count or exists (
    select 1 from public.daily_full_stack_extras
    where user_id = account_id and plan_date = p_plan_date and track = p_track and batch_start = latest_batch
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

  if p_track = 'dsa' then
    -- Match Today: stop at the first unfinished topic in the earliest unfinished unit.
    for dsa_unit in select * from public.dsa_extra_units order by unit_order
    loop
      select id into next_dsa_topic from unnest(dsa_unit.topic_ids) with ordinality as topic(id, n)
        where not id = any(checked_topics) order by n limit 1;
      if not found then
        finished_dsa_units := array_append(finished_dsa_units, dsa_unit.unit_order);
        continue;
      end if;
      if dsa_unit.prerequisites <@ finished_dsa_units
        and not next_dsa_topic = any(checklist_ids || existing_ids) then
        insert into public.daily_full_stack_extras
          (user_id, plan_date, position, batch_start, topic_id, time_zone, track)
        values (account_id, p_plan_date, total_before + 1, total_before + 1, next_dsa_topic, p_time_zone, p_track);
      end if;
      return;
    end loop;
    return;
  end if;

  for candidate in
    select topic_id, eligible from public.read_full_stack_milestone()
      where not completed and not prerequisite_only
        and not topic_id = any(checklist_ids || existing_ids)
      order by step_number
  loop
    exit when not candidate.eligible;
    added := added + 1;
    insert into public.daily_full_stack_extras (user_id, plan_date, position, batch_start, topic_id, time_zone)
    values (account_id, p_plan_date, total_before + added, total_before + 1, candidate.topic_id, p_time_zone);
    exit when added = 4;
  end loop;
end;
$$;

-- Keep the original RPCs available for older deployed clients.
create or replace function public.fetch_daily_full_stack_extras(p_plan_date date, p_expected_count integer, p_time_zone text)
returns void
language sql security definer set search_path = ''
as $$
  select public.fetch_daily_extras(p_plan_date, p_expected_count, p_time_zone, 'full-stack');
$$;

revoke all on function public.read_daily_extras(date[]) from public, anon, authenticated;
revoke all on function public.return_daily_extra(date, uuid) from public, anon, authenticated;
revoke all on function public.fetch_daily_extras(date, integer, text, text) from public, anon, authenticated;
grant execute on function public.read_daily_extras(date[]) to authenticated;
grant execute on function public.return_daily_extra(date, uuid) to authenticated;
grant execute on function public.fetch_daily_extras(date, integer, text, text) to authenticated;

commit;
