import { config } from "zod/v4/core";

// Zod compile ses schémas avec eval quand il le peut ; la politique de sécurité du site (next.config.ts) l'interdit.
config({ jitless: true });
