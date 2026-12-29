begin;

create extension if not exists pgtap;

select plan(8);

-- Test identities are created by the Supabase test setup and carry these UUIDs.
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
select public.create_household('Beta House', 'Owner', 'America/Regina') as owner_household
\gset

select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000002', true);
select not public.is_member(:'owner_household') as outsider_is_not_member,
       'outsider cannot read or join before invite' as description;

select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
select public.create_invite(:'owner_household') as beta_invite
\gset

select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000002', true);
select public.join_household(:'beta_invite', 'Member') as joined_household;

select not public.is_member('00000000-0000-4000-8000-000000000099') as random_house_is_hidden,
       'outsider cannot discover a random household' as description;

select lives_ok(
  $$select public.add_shopping_item('' || :'owner_household' || '', 'Milk')$$,
  'joined member can add household shopping'
) ;

select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000003', true);
select throws_ok(
  $$select public.add_shopping_item('' || :'owner_household' || '', 'Hidden item')$$,
  'not a member',
  'outsider cannot write household shopping'
);

select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000002', true);
select lives_ok(
  $$select public.create_chore('' || :'owner_household' || '', 'Kitchen', 7,
    array(select id from public.members where household_id = '' || :'owner_household' || '' and left_at is null),
    current_date)$$,
  'member can create chore'
);

select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000003', true);
select throws_ok(
  $$select public.update_house_rules('' || :'owner_household' || '', 'unauthorized')$$,
  'not a member',
  'outsider cannot edit house rules'
);

select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
select lives_ok(
  $$select public.remove_member(
    (select id from public.members where household_id = '' || :'owner_household' || ''
     and user_id = '10000000-0000-4000-8000-000000000002'))$$,
  'owner can remove member'
);

select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000002', true);
select throws_ok(
  $$select public.add_shopping_item('' || :'owner_household' || '', 'Removed item')$$,
  'not a member',
  'removed member cannot write household shopping'
);

select finish();
rollback;
