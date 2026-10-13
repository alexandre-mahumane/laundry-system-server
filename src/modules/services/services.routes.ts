import { Request, Response, Router } from 'express';
import { and, asc, eq, ne, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/connection';
import { laundryService, orderService } from '../../db/schemasPath';
import { ConflictError } from '../../helpers/errors';
import { moneySchema, optionalText, parse, uuidSchema } from '../../helpers/validation';
import { authenticate, authorize, requireActiveSubscription } from '../../middleware/auth.middleware';
import { access } from '../access/access.service';

const serviceSchema = z.object({
  name: z.string().trim().min(2, 'Indique o nome do serviço.').max(100),
  price: moneySchema,
  description: optionalText(255).nullable(),
  isActive: z.boolean().optional(),
});

async function assertNameFree(laundryId: string, name: string, exceptId?: string) {
  const [existing] = await db
    .select({ id: laundryService.id })
    .from(laundryService)
    .where(
      and(
        eq(laundryService.laundryId, laundryId),
        sql`LOWER(${laundryService.name}) = LOWER(${name})`,
        exceptId ? ne(laundryService.id, exceptId) : undefined,
      ),
    );
  if (existing) throw new ConflictError('Já existe um serviço com este nome nesta lavandaria.');
}

const controller = {
  async list(req: Request, res: Response) {
    const laundryId = parse(uuidSchema, req.params.laundryId);
    await access.laundry(req.auth, laundryId);
    const includeInactive = req.query.includeInactive === 'true';

    const rows = await db
      .select()
      .from(laundryService)
      .where(and(eq(laundryService.laundryId, laundryId), includeInactive ? undefined : eq(laundryService.isActive, true)))
      .orderBy(asc(laundryService.name));
    res.json(rows);
  },

  async get(req: Request, res: Response) {
    res.json(await access.service(req.auth, parse(uuidSchema, req.params.serviceId)));
  },

  async create(req: Request, res: Response) {
    const laundryId = parse(uuidSchema, req.params.laundryId);
    await access.laundry(req.auth, laundryId);
    const input = parse(serviceSchema, req.body);
    await assertNameFree(laundryId, input.name);

    const [created] = await db.insert(laundryService).values({ ...input, laundryId }).returning();
    res.status(201).json(created);
  },

  async update(req: Request, res: Response) {
    const service = await access.service(req.auth, parse(uuidSchema, req.params.serviceId));
    const input = parse(serviceSchema.partial(), req.body);
    if (input.name) await assertNameFree(service.laundryId, input.name, service.id);

    // Alterar o preço não mexe nos pedidos antigos: cada linha guarda o seu próprio preço.
    const [updated] = await db.update(laundryService).set(input).where(eq(laundryService.id, service.id)).returning();
    res.json(updated);
  },

  /** Apaga se nunca foi usado; caso contrário apenas desativa (para manter o histórico). */
  async remove(req: Request, res: Response) {
    const service = await access.service(req.auth, parse(uuidSchema, req.params.serviceId));
    const [usage] = await db
      .select({ total: sql<number>`COUNT(*)::int` })
      .from(orderService)
      .where(eq(orderService.serviceId, service.id));

    if (usage.total > 0) {
      await db.update(laundryService).set({ isActive: false }).where(eq(laundryService.id, service.id));
      return res.json({ message: 'O serviço já foi usado em pedidos, por isso foi desativado.', deactivated: true });
    }

    await db.delete(laundryService).where(eq(laundryService.id, service.id));
    res.json({ message: 'Serviço apagado.', deactivated: false });
  },
};

const router = Router();
router.use(authenticate, requireActiveSubscription);

// Operadores só consultam o catálogo; alterações são do admin.
router.get('/laundry/:laundryId', authorize('admin', 'operator', 'staff'), controller.list);
router.get('/:serviceId', authorize('admin', 'operator', 'staff'), controller.get);
router.post('/laundry/:laundryId', authorize('admin', 'staff'), controller.create);
router.put('/:serviceId', authorize('admin', 'staff'), controller.update);
router.delete('/:serviceId', authorize('admin', 'staff'), controller.remove);

export default router;
