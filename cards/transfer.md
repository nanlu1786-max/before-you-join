# Transfer gate | COPY

When can a shipping instruction move? Check scope, origin and multiplicity first. Then require exactly one source row with a nonempty text note and one target with an explicitly empty note. Copy only that note. Preserve the order of today's list. An existing target instruction wins, even if it conflicts with yesterday's. An absent target field is not an empty field.

If no source matches, leave the row unchanged and report NO_SOURCE. If a source note is missing, blank or not text, return HOLD_NOTE. Report KEEP when the destination is occupied. A search receipt authenticates the rule lookup. It cannot establish that a spreadsheet actually preserved text, that identifiers are authentic, or that a carrier received instructions.
