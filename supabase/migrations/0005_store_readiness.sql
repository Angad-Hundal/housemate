create or replace function public.delete_push_tokens(p_token text default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'sign in required'; end if;
  if p_token is null then
    delete from public.push_tokens where user_id = auth.uid();
  else
    delete from public.push_tokens where token = p_token and user_id = auth.uid();
  end if;
end $$;

grant execute on function public.delete_push_tokens(text) to authenticated;
