import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const { createClientMock } = vi.hoisted(() => ({
  createClientMock: vi.fn(),
}));

vi.mock('@/lib/supabase/server', () => ({
  createClient: createClientMock,
}));

import { GET, POST } from '@/app/api/subscriptions/route';
import { DELETE, PATCH } from '@/app/api/subscriptions/[id]/route';

const USER_ID = 'user-123';
const SUBSCRIPTION_ID = '3b241101-e2bb-4255-8caf-4136c566a962';
const OTHER_SUBSCRIPTION_ID = 'fb9f7335-205a-47bb-a2b9-62e7c9ad1a20';

type DatabaseError = { message: string; details?: string };
type DatabaseResult = { data: unknown; error: DatabaseError | null };

type QueryBuilder = {
  select: ReturnType<typeof vi.fn>;
  insert: ReturnType<typeof vi.fn>;
  update: ReturnType<typeof vi.fn>;
  delete: ReturnType<typeof vi.fn>;
  eq: ReturnType<typeof vi.fn>;
  order: ReturnType<typeof vi.fn>;
  single: ReturnType<typeof vi.fn>;
  maybeSingle: ReturnType<typeof vi.fn>;
};

function mockSupabase({
  userId = USER_ID,
  result = { data: null, error: null },
}: {
  userId?: string | null;
  result?: DatabaseResult;
} = {}) {
  const builder = {} as QueryBuilder;
  builder.select = vi.fn(() => builder);
  builder.insert = vi.fn(() => builder);
  builder.update = vi.fn(() => builder);
  builder.delete = vi.fn(() => builder);
  builder.eq = vi.fn(() => builder);
  builder.order = vi.fn(async () => result);
  builder.single = vi.fn(async () => result);
  builder.maybeSingle = vi.fn(async () => result);

  const from = vi.fn(() => builder);
  const getUser = vi.fn(async () => ({
    data: { user: userId ? { id: userId } : null },
  }));
  const client = { auth: { getUser }, from };
  createClientMock.mockResolvedValue(client);
  return { builder, client, from, getUser };
}

function request(method: 'POST' | 'PATCH' | 'DELETE', body?: unknown, rawBody?: string): NextRequest {
  return new NextRequest(`http://localhost/api/subscriptions/${SUBSCRIPTION_ID}`, {
    method,
    headers: body === undefined && rawBody === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: rawBody ?? (body === undefined ? undefined : JSON.stringify(body)),
  });
}

const context = (id = SUBSCRIPTION_ID) => ({ params: Promise.resolve({ id }) });

const validCreate = {
  name: 'RecurCue Pro',
  price: '5.00',
  cycle: 'monthly',
  category: 'Productivity',
  next_charge_date: '2026-10-05',
};

beforeEach(() => {
  createClientMock.mockReset();
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('subscription routes authentication', () => {
  it('rejects unauthenticated GET before querying the database', async () => {
    const { from } = mockSupabase({ userId: null });

    const response = await GET();

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: 'Unauthorized' });
    expect(from).not.toHaveBeenCalled();
  });

  it.each([
    ['POST', () => POST(request('POST', validCreate))],
    ['PATCH', () => PATCH(request('PATCH', { status: 'paused' }), context())],
    ['DELETE', () => DELETE(request('DELETE'), context())],
  ])('rejects unauthenticated %s mutations before accessing subscriptions', async (_method, invoke) => {
    const { from } = mockSupabase({ userId: null });

    const response = await invoke();

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: 'Unauthorized' });
    expect(from).not.toHaveBeenCalled();
  });
});

describe('GET /api/subscriptions', () => {
  it('lists only the authenticated owner rows in newest-first order', async () => {
    const rows = [{ id: SUBSCRIPTION_ID, user_id: USER_ID, name: 'Example' }];
    const { builder, from } = mockSupabase({ result: { data: rows, error: null } });

    const response = await GET();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(rows);
    expect(from).toHaveBeenCalledWith('subscriptions');
    expect(builder.select).toHaveBeenCalledWith('*');
    expect(builder.eq).toHaveBeenCalledWith('user_id', USER_ID);
    expect(builder.order).toHaveBeenCalledWith('created_at', { ascending: false });
  });

  it('returns a sanitized database error', async () => {
    mockSupabase({
      result: { data: null, error: { message: 'password=top-secret', details: 'internal table path' } },
    });

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body).toEqual({ error: 'Could not load subscriptions.' });
    expect(JSON.stringify(body)).not.toContain('top-secret');
  });
});

describe('POST /api/subscriptions', () => {
  it('sets ownership from the authenticated session', async () => {
    const created = { id: SUBSCRIPTION_ID, user_id: USER_ID, ...validCreate, price: 5 };
    const { builder } = mockSupabase({ result: { data: created, error: null } });

    const response = await POST(request('POST', validCreate));

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual(created);
    expect(builder.insert).toHaveBeenCalledOnce();
    expect(builder.insert).toHaveBeenCalledWith(expect.objectContaining({
      user_id: USER_ID,
      name: 'RecurCue Pro',
      price: 5,
      cycle: 'monthly',
    }));
  });

  it('rejects a malicious client-supplied owner before any database query', async () => {
    const { from } = mockSupabase();

    const response = await POST(request('POST', { ...validCreate, user_id: 'attacker-selected-owner' }));

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: 'Unexpected field: user_id.' });
    expect(from).not.toHaveBeenCalled();
  });

  it('rejects malformed JSON and invalid subscription fields', async () => {
    const { from } = mockSupabase();
    const malformed = await POST(request('POST', undefined, '{'));
    expect(malformed.status).toBe(400);
    expect(await malformed.json()).toEqual({ error: 'Request body must be valid JSON.' });

    const invalidDate = await POST(request('POST', { ...validCreate, next_charge_date: '2026-02-31' }));
    expect(invalidDate.status).toBe(400);
    expect((await invalidDate.json()).error).toContain('valid calendar date');
    expect(from).not.toHaveBeenCalled();
  });

  it('returns a sanitized database error', async () => {
    mockSupabase({ result: { data: null, error: { message: 'insert leaked internal SQL' } } });

    const response = await POST(request('POST', validCreate));
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body).toEqual({ error: 'Could not create the subscription.' });
    expect(JSON.stringify(body)).not.toContain('internal SQL');
  });
});

describe('PATCH /api/subscriptions/:id', () => {
  it('updates only the row matching both id and authenticated owner', async () => {
    const updated = { id: SUBSCRIPTION_ID, user_id: USER_ID, status: 'paused' };
    const { builder } = mockSupabase({ result: { data: updated, error: null } });

    const response = await PATCH(request('PATCH', { status: 'paused' }), context());

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(updated);
    expect(builder.update).toHaveBeenCalledWith({ status: 'paused' });
    expect(builder.eq.mock.calls).toEqual([
      ['id', SUBSCRIPTION_ID],
      ['user_id', USER_ID],
    ]);
    expect(builder.select).toHaveBeenCalledWith();
    expect(builder.maybeSingle).toHaveBeenCalledOnce();
  });

  it('returns 404 when no owned row matches', async () => {
    mockSupabase({ result: { data: null, error: null } });

    const response = await PATCH(request('PATCH', { status: 'paused' }), context(OTHER_SUBSCRIPTION_ID));

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: 'Subscription not found.' });
  });

  it('rejects malicious fields and malformed ids before mutation', async () => {
    const { builder } = mockSupabase();
    const malicious = await PATCH(request('PATCH', { is_pro: true }), context());
    expect(malicious.status).toBe(400);
    expect(await malicious.json()).toEqual({ error: 'Unexpected field: is_pro.' });
    expect(builder.update).not.toHaveBeenCalled();

    createClientMock.mockClear();
    const badId = await PATCH(request('PATCH', { status: 'paused' }), context('not-a-uuid'));
    expect(badId.status).toBe(400);
    expect(await badId.json()).toEqual({ error: 'Invalid subscription id.' });
    expect(createClientMock).not.toHaveBeenCalled();
  });

  it('returns a sanitized database error', async () => {
    mockSupabase({ result: { data: null, error: { message: 'update leaked postgres details' } } });

    const response = await PATCH(request('PATCH', { status: 'paused' }), context());
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body).toEqual({ error: 'Could not update the subscription.' });
    expect(JSON.stringify(body)).not.toContain('postgres');
  });
});

describe('DELETE /api/subscriptions/:id', () => {
  it('deletes only the row matching both id and authenticated owner', async () => {
    const { builder } = mockSupabase({ result: { data: { id: SUBSCRIPTION_ID }, error: null } });

    const response = await DELETE(request('DELETE'), context());

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ success: true });
    expect(builder.delete).toHaveBeenCalledOnce();
    expect(builder.eq.mock.calls).toEqual([
      ['id', SUBSCRIPTION_ID],
      ['user_id', USER_ID],
    ]);
    expect(builder.select).toHaveBeenCalledWith('id');
    expect(builder.maybeSingle).toHaveBeenCalledOnce();
  });

  it('returns 404 when no owned row matches', async () => {
    mockSupabase({ result: { data: null, error: null } });

    const response = await DELETE(request('DELETE'), context(OTHER_SUBSCRIPTION_ID));

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: 'Subscription not found.' });
  });

  it('rejects malformed ids before authentication or mutation', async () => {
    mockSupabase();
    createClientMock.mockClear();

    const response = await DELETE(request('DELETE'), context('../profiles'));

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: 'Invalid subscription id.' });
    expect(createClientMock).not.toHaveBeenCalled();
  });

  it('returns a sanitized database error', async () => {
    mockSupabase({ result: { data: null, error: { message: 'delete leaked row security internals' } } });

    const response = await DELETE(request('DELETE'), context());
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body).toEqual({ error: 'Could not delete the subscription.' });
    expect(JSON.stringify(body)).not.toContain('row security');
  });
});
