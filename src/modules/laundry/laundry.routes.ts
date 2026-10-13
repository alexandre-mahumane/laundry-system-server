import { Request, Response, Router } from 'express';
import { z } from 'zod';
import { authenticate, authorize, requireActiveSubscription } from '../../middleware/auth.middleware';
import { paginationSchema, parse, uuidSchema } from '../../helpers/validation';
import { access } from '../access/access.service';
import { laundrySchema } from './laundry.schemas';
import { LaundryService } from './laundry.service';

const service = new LaundryService();
const router = Router();
router.use(authenticate, requireActiveSubscription);

router.get('/mine', authorize('admin', 'operator'), async (req: Request, res: Response) => {
  res.json(await service.mine(req.auth));
});

router.get('/', authorize('staff'), async (req: Request, res: Response) => {
  const { page, limit, search } = parse(paginationSchema.extend({ search: z.string().trim().optional() }), req.query);
  res.json(await service.listAll(page, limit, search));
});

router.post('/', authorize('admin'), async (req: Request, res: Response) => {
  res.status(201).json(await service.createForAdmin(req.auth, parse(laundrySchema, req.body)));
});

router.get('/:laundryId', authorize('admin', 'operator', 'staff'), async (req: Request, res: Response) => {
  res.json(await access.laundry(req.auth, parse(uuidSchema, req.params.laundryId)));
});

router.put('/:laundryId', authorize('admin', 'staff'), async (req: Request, res: Response) => {
  const laundryId = parse(uuidSchema, req.params.laundryId);
  res.json(await service.update(req.auth, laundryId, parse(laundrySchema.partial(), req.body)));
});

router.delete('/:laundryId', authorize('admin', 'staff'), async (req: Request, res: Response) => {
  await service.remove(req.auth, parse(uuidSchema, req.params.laundryId));
  res.json({ message: 'Lavandaria removida.' });
});

export default router;
