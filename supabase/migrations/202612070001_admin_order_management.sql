alter table public.orders
  drop constraint if exists orders_status_check;

update public.orders
set status = case status
  when 'pending_whatsapp' then 'pending'
  when 'confirmed' then 'paid'
  else status
end;

alter table public.orders
  alter column status set default 'pending',
  add constraint orders_status_check
    check (status in ('pending', 'paid', 'failed', 'cancelled'));

create or replace function public.cancel_order(p_order_number text)
returns public.orders
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders%rowtype;
begin
  if (select auth.uid()) is null then
    raise exception 'Sign in before cancelling an order.';
  end if;

  select * into v_order
  from public.orders
  where order_number = p_order_number
    and user_id = (select auth.uid())
  for update;

  if not found then
    raise exception 'This order is not available to your account.';
  end if;
  if v_order.status <> 'pending' then
    raise exception 'Only pending orders can be cancelled.';
  end if;

  update public.orders
  set status = 'cancelled'
  where id = v_order.id
  returning * into v_order;

  return v_order;
end;
$$;

create or replace function public.admin_dashboard_stats()
returns table (
  product_count bigint,
  order_count bigint,
  customer_count bigint,
  pending_order_count bigint,
  order_value numeric
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (select public.is_admin()) then
    raise exception 'Administrator access is required.';
  end if;

  return query
  select
    (select count(*) from public.products),
    (select count(*) from public.orders),
    (select count(*) from public.profiles where role = 'customer'),
    (select count(*) from public.orders where status = 'pending'),
    coalesce((select sum(subtotal) from public.orders where status <> 'cancelled'), 0);
end;
$$;

revoke all on function public.admin_dashboard_stats() from public, anon;
grant execute on function public.admin_dashboard_stats() to authenticated;

create or replace function public.admin_update_order_status(
  p_order_number text,
  p_status text
)
returns public.orders
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders%rowtype;
begin
  if (select auth.uid()) is null then
    raise exception 'Sign in before updating an order.';
  end if;
  if not (select public.is_admin()) then
    raise exception 'Administrator access is required.';
  end if;
  if p_status is null or p_status not in ('pending', 'paid', 'failed') then
    raise exception 'Choose pending, paid, or failed as the order status.';
  end if;

  select * into v_order
  from public.orders
  where order_number = p_order_number
  for update;

  if not found then
    raise exception 'Order not found.';
  end if;
  if v_order.status = 'cancelled' then
    raise exception 'Cancelled orders cannot be updated.';
  end if;

  update public.orders
  set status = p_status
  where id = v_order.id
  returning * into v_order;

  return v_order;
end;
$$;

revoke all on function public.admin_update_order_status(text, text) from public, anon;
grant execute on function public.admin_update_order_status(text, text) to authenticated;

create or replace function public.admin_delete_order(p_order_number text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'Sign in before deleting an order.';
  end if;
  if not (select public.is_admin()) then
    raise exception 'Administrator access is required.';
  end if;

  delete from public.orders
  where order_number = p_order_number;

  if not found then
    raise exception 'Order not found.';
  end if;

  return true;
end;
$$;

revoke all on function public.admin_delete_order(text) from public, anon;
grant execute on function public.admin_delete_order(text) to authenticated;
