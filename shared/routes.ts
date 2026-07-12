import { z } from 'zod';
import { 
  insertUserSchema, 
  insertViolationSchema, 
  insertPermitSchema,
  users,
  projects,
  violations,
  permits,
  manpowerLogs,
  observations,
  notifications,
  activities,
  riskRegister,
  villas,
  safetyTasks,
  equipment,
  entrySchedules
} from './schema';

export type SafeUser = Omit<typeof users.$inferSelect, 'password'>;

export const errorSchemas = {
  validation: z.object({
    message: z.string(),
    field: z.string().optional(),
  }),
  notFound: z.object({
    message: z.string(),
  }),
  internal: z.object({
    message: z.string(),
  }),
};

export const api = {
  auth: {
    login: {
      method: 'POST' as const,
      path: '/api/auth/login',
      input: z.object({
        username: z.string(),
        password: z.string(),
        role: z.string().optional(), // Optional constraint for main contractor login flow
      }),
      responses: {
        200: z.custom<SafeUser>(),
        401: z.object({ message: z.string() }),
      },
    },
    register: { // For seeding/admin use mostly
      method: 'POST' as const,
      path: '/api/auth/register',
      input: insertUserSchema,
      responses: {
        201: z.custom<SafeUser>(),
        400: errorSchemas.validation,
      },
    }
  },
  projects: {
    list: {
      method: 'GET' as const,
      path: '/api/projects',
      responses: {
        200: z.array(z.custom<typeof projects.$inferSelect>()),
      },
    },
    get: {
      method: 'GET' as const,
      path: '/api/projects/:id',
      responses: {
        200: z.custom<typeof projects.$inferSelect>(),
        404: errorSchemas.notFound,
      },
    },
  },
  violations: {
    list: {
      method: 'GET' as const,
      path: '/api/violations',
      input: z.object({
        projectId: z.string().optional(),
        contractorId: z.string().optional(),
      }).optional(),
      responses: {
        200: z.array(z.custom<typeof violations.$inferSelect>()),
      },
    },
    create: {
      method: 'POST' as const,
      path: '/api/violations',
      input: insertViolationSchema,
      responses: {
        201: z.custom<typeof violations.$inferSelect>(),
        400: errorSchemas.validation,
      },
    },
  },
  permits: {
    list: {
      method: 'GET' as const,
      path: '/api/permits',
      input: z.object({
        projectId: z.string().optional(),
        subcontractorId: z.string().optional(),
      }).optional(),
      responses: {
        200: z.array(z.custom<typeof permits.$inferSelect>()),
      },
    },
    create: {
      method: 'POST' as const,
      path: '/api/permits',
      input: insertPermitSchema,
      responses: {
        201: z.custom<typeof permits.$inferSelect>(),
        400: errorSchemas.validation,
      },
    },
  },
  stats: {
    manpower: {
      method: 'GET' as const,
      path: '/api/projects/:id/manpower',
      responses: {
        200: z.array(z.custom<typeof manpowerLogs.$inferSelect>()),
      },
    },
    observations: {
      method: 'GET' as const,
      path: '/api/projects/:id/observations',
      responses: {
        200: z.array(z.custom<typeof observations.$inferSelect>()),
      },
    }
  },
  notifications: {
    list: {
      method: 'GET' as const,
      path: '/api/notifications',
      responses: {
        200: z.array(z.custom<typeof notifications.$inferSelect>()),
      },
    },
    markRead: {
      method: 'PATCH' as const,
      path: '/api/notifications/:id/read',
      responses: {
        200: z.object({ success: z.boolean() }),
      },
    },
    markAllRead: {
      method: 'PATCH' as const,
      path: '/api/notifications/read-all',
      input: z.object({ projectId: z.number(), recipientRole: z.string() }),
      responses: {
        200: z.object({ success: z.boolean() }),
      },
    },
  },
  permitActions: {
    suspend: {
      method: 'PATCH' as const,
      path: '/api/permits/:id/suspend',
      responses: {
        200: z.custom<typeof permits.$inferSelect>(),
        404: z.object({ message: z.string() }),
      },
    },
    reactivate: {
      method: 'PATCH' as const,
      path: '/api/permits/:id/reactivate',
      responses: {
        200: z.custom<typeof permits.$inferSelect>(),
        404: z.object({ message: z.string() }),
      },
    },
    suspendAll: {
      method: 'POST' as const,
      path: '/api/permits/suspend-all',
      input: z.object({ projectId: z.number() }),
      responses: {
        200: z.object({ suspended: z.array(z.custom<typeof permits.$inferSelect>()), notificationsSent: z.number() }),
      },
    },
  },
  gateSecurityActions: {
    approveEntry: {
      method: 'PATCH' as const,
      path: '/api/gate-passes/:id/approve-entry',
      responses: {
        200: z.custom<typeof permits.$inferSelect>(),
        404: z.object({ message: z.string() }),
      },
    },
    recordExit: {
      method: 'PATCH' as const,
      path: '/api/gate-passes/:id/record-exit',
      responses: {
        200: z.custom<typeof permits.$inferSelect>(),
        404: z.object({ message: z.string() }),
      },
    },
    lookupByPlate: {
      method: 'GET' as const,
      path: '/api/gate-passes/lookup',
      input: z.object({
        plateNumber: z.string(),
        projectId: z.string(),
      }),
      responses: {
        200: z.custom<typeof permits.$inferSelect>(),
        404: z.object({ message: z.string() }),
      },
    },
  },
  activities: {
    list: {
      method: 'GET' as const,
      path: '/api/activities',
      responses: {
        200: z.array(z.custom<typeof activities.$inferSelect>()),
      },
    },
  },
  risks: {
    list: {
      method: 'GET' as const,
      path: '/api/risks',
      responses: {
        200: z.array(z.custom<typeof riskRegister.$inferSelect>()),
      },
    },
  },
  villas: {
    list: {
      method: 'GET' as const,
      path: '/api/villas',
      responses: {
        200: z.array(z.custom<typeof villas.$inferSelect>()),
      },
    },
  },
  safetyTasks: {
    list: {
      method: 'GET' as const,
      path: '/api/safety-tasks',
      responses: {
        200: z.array(z.custom<typeof safetyTasks.$inferSelect>()),
      },
    },
    create: {
      method: 'POST' as const,
      path: '/api/safety-tasks',
      responses: {
        201: z.custom<typeof safetyTasks.$inferSelect>(),
      },
    },
    update: {
      method: 'PATCH' as const,
      path: '/api/safety-tasks/:id',
      responses: {
        200: z.custom<typeof safetyTasks.$inferSelect>(),
        404: z.object({ message: z.string() }),
      },
    },
  },
  equipment: {
    list: {
      method: 'GET' as const,
      path: '/api/equipment',
      responses: {
        200: z.array(z.custom<typeof equipment.$inferSelect>()),
      },
    },
    create: {
      method: 'POST' as const,
      path: '/api/equipment',
      responses: {
        201: z.custom<typeof equipment.$inferSelect>(),
      },
    },
    update: {
      method: 'PATCH' as const,
      path: '/api/equipment/:id',
      responses: {
        200: z.custom<typeof equipment.$inferSelect>(),
        404: z.object({ message: z.string() }),
      },
    },
  },
  entrySchedules: {
    list: {
      method: 'GET' as const,
      path: '/api/entry-schedules',
      responses: {
        200: z.array(z.custom<typeof entrySchedules.$inferSelect>()),
      },
    },
    create: {
      method: 'POST' as const,
      path: '/api/entry-schedules',
      responses: {
        200: z.custom<typeof entrySchedules.$inferSelect>(),
      },
    },
  },
};

export function buildUrl(path: string, params?: Record<string, string | number>): string {
  let url = path;
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (url.includes(`:${key}`)) {
        url = url.replace(`:${key}`, String(value));
      }
    });
  }
  return url;
}
