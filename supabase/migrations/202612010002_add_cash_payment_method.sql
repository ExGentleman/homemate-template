alter table public.orders
  drop constraint if exists orders_payment_method_check,
  add constraint orders_payment_method_check
    check (payment_method in ('ecocash', 'innbucks', 'card', 'cash'));

create or replace function public.create_order(
  p_order_number text,
  p_payment_method text,
  p_items jsonb
)
returns public.orders
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item jsonb;
  v_product public.products%rowtype;
  v_quantity integer;
  v_subtotal numeric(12, 2) := 0;
  v_snapshot jsonb := '[]'::jsonb;
  v_order public.orders%rowtype;
begin
  if (select auth.uid()) is null then
    raise exception 'Sign in before placing an order.';
  end if;
  if coalesce(p_order_number, '') !~ '^HM-[0-9]{8}-[A-Z0-9]{6}$' then
    raise exception 'Invalid order reference.';
  end if;
  if p_payment_method is null or p_payment_method not in ('ecocash', 'innbucks', 'card', 'cash') then
    raise exception 'Choose a supported payment method.';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Your cart is empty.';
  end if;
  if exists (
    select 1
    from jsonb_array_elements(p_items) as submitted(value)
    group by submitted.value ->> 'product_id'
    having count(*) > 1
  ) then
    raise exception 'Each product may only appear once in the cart.';
  end if;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    if coalesce(v_item ->> 'product_id', '') = ''
      or coalesce(v_item ->> 'quantity', '') !~ '^[1-9][0-9]*$' then
      raise exception 'Invalid cart item.';
    end if;

    v_quantity := (v_item ->> 'quantity')::integer;
    select * into v_product
    from public.products
    where id = v_item ->> 'product_id';

    if not found then
      raise exception 'A product in your cart is no longer available.';
    end if;
    if v_quantity > v_product.stock then
      raise exception 'Not enough stock for %.', v_product.name;
    end if;

    v_subtotal := v_subtotal + (v_product.price * v_quantity);
    v_snapshot := v_snapshot || jsonb_build_array(jsonb_build_object(
      'product_id', v_product.id,
      'name', v_product.name,
      'variant', v_product.variant,
      'price', v_product.price,
      'quantity', v_quantity,
      'image', v_product.image
    ));
  end loop;

  insert into public.orders (order_number, user_id, items, subtotal, payment_method)
  values (p_order_number, (select auth.uid()), v_snapshot, v_subtotal, p_payment_method)
  returning * into v_order;
  return v_order;
end;
$$;
