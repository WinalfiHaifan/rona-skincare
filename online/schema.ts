import { sqliteTable, text, integer, real, primaryKey } from 'drizzle-orm/sqlite-core'

export const members = sqliteTable('members', {
  id: text('id').primaryKey(), nickname: text('nickname').notNull(),
  revision: integer('revision').notNull().default(0), salt: text('salt'), iv: text('iv'),
  writeRef: text('write_ref'), syncedAt: text('synced_at'), createdAt: text('created_at').notNull(),
})
export const parts = sqliteTable('snapshot_parts', {
  memberId: text('member_id').notNull().references(()=>members.id,{onDelete:'cascade'}),
  part: integer('part').notNull(), payload: text('payload').notNull(),
}, t=>[primaryKey({columns:[t.memberId,t.part]})])
export const feedback = sqliteTable('feedback', {
  responseId:text('response_id').primaryKey(), consentAt:text('consent_at').notNull(),
  answers:text('answers').notNull(), tasks:text('tasks').notNull(), score:real('score').notNull(),
  language:text('language').notNull(), version:text('version').notNull()
})
export const controls = sqliteTable('controls', {
  key:text('key').primaryKey(), value:text('value').notNull(), updatedAt:text('updated_at').notNull()
})
export const assignments = sqliteTable('assignments', {
  id:text('id').primaryKey(), tokenDigest:text('token_digest').notNull().unique(),
  reviewer:text('reviewer'), issuedAt:text('issued_at').notNull(),
  expires:text('expires').notNull(), status:text('status').notNull()
})
export const reviews = sqliteTable('reviews', {
  assignmentId:text('assignment_id').notNull().references(()=>assignments.id,{onDelete:'cascade'}),
  position:integer('position').notNull(), ingredientA:text('ingredient_a').notNull(),
  ingredientB:text('ingredient_b').notNull(), decision:text('decision').notNull(),
  context:text('context').notNull(), reference:text('reference').notNull(), reviewedAt:text('reviewed_at').notNull()
}, t=>[primaryKey({columns:[t.assignmentId,t.position]})])
