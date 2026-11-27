import { defineEntities } from "@/packages/admin/index.jsx";
import { users } from "./users";
import { candidates } from "./candidates";
import { companies } from "./companies";
import { candidateExport } from "./export";

export const entities = defineEntities({
  companies,
  candidates,
  candidateExport,
  users,
})
