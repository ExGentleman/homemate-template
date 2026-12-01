insert into public.profiles (
  id,
  first_name,
  last_name,
  email,
  phone,
  account_type,
  business_name
)
select
  users.id,
  coalesce(users.raw_user_meta_data ->> 'first_name', ''),
  coalesce(users.raw_user_meta_data ->> 'last_name', ''),
  coalesce(users.email, ''),
  coalesce(users.raw_user_meta_data ->> 'phone', ''),
  case
    when users.raw_user_meta_data ->> 'account_type' = 'business' then 'business'
    else 'individual'
  end,
  case
    when users.raw_user_meta_data ->> 'account_type' = 'business'
      then coalesce(users.raw_user_meta_data ->> 'business_name', '')
    else ''
  end
from auth.users as users
on conflict (id) do nothing;
