begin;
select plan(18);

insert into auth.users(id,email,raw_user_meta_data) values
 ('d1000000-0000-4000-8000-000000000001','pd-owner@demo.orpon.test','{}'::jsonb),
 ('d1000000-0000-4000-8000-000000000002','pd-other@demo.orpon.test','{}'::jsonb),
 ('d1000000-0000-4000-8000-000000000003','pd-admin@demo.orpon.test','{}'::jsonb);
insert into public.role_grants(user_id,role,state) values
 ('d1000000-0000-4000-8000-000000000003','ADMIN','APPROVED');
insert into public.verification_requests(id,requester_user_id,target,details,state,reason,reviewed_by) values
 ('d5000000-0000-4000-8000-000000000001','d1000000-0000-4000-8000-000000000001','{"type":"FOOD_DONOR","donorClass":"HOUSEHOLD_PACKAGED"}','Synthetic food donor','APPROVED','Synthetic approval','d1000000-0000-4000-8000-000000000003');
insert into public.food_donor_reviews(verification_id,user_id,donor_class,state,reviewed_by,policy_version,synthetic) values
 ('d5000000-0000-4000-8000-000000000001','d1000000-0000-4000-8000-000000000001','HOUSEHOLD_PACKAGED','APPROVED','d1000000-0000-4000-8000-000000000003','SYNTHETIC-P1',true);

insert into public.listings(id,donor_user_id,kind,title,description,category,unit,quantity,status,area,latitude,longitude,pickup_point_id,pickup_start,pickup_end,cutoff,condition) values
 ('d2000000-0000-4000-8000-000000000001','d1000000-0000-4000-8000-000000000001','ITEM','Draft item with photo','Synthetic item','BOOKS','UNIT',2,'DRAFT','Dhanmondi',23.75,90.38,'60000000-0000-4000-8000-000000000001',now()+interval '1 hour',now()+interval '3 hours',now()+interval '3 hours','GOOD'),
 ('d2000000-0000-4000-8000-000000000002','d1000000-0000-4000-8000-000000000001','ITEM','Claimed item','Synthetic item','BOOKS','UNIT',2,'PUBLISHED','Dhanmondi',23.75,90.38,'60000000-0000-4000-8000-000000000001',now()+interval '1 hour',now()+interval '3 hours',now()+interval '3 hours','GOOD');

insert into public.listings(id,donor_user_id,kind,title,description,category,unit,quantity,status,area,latitude,longitude,pickup_point_id,pickup_start,pickup_end,cutoff,food,batch_id,food_review_by) values
 ('d2000000-0000-4000-8000-000000000003','d1000000-0000-4000-8000-000000000001','FOOD','Published food','Synthetic food','PACKAGED_FOOD','PACK',2,'PUBLISHED','Dhanmondi',23.75,90.38,'60000000-0000-4000-8000-000000000001',now()+interval '1 hour',now()+interval '3 hours',now()+interval '3 hours',
  jsonb_build_object('source','HOUSEHOLD_PACKAGED','ingredients','Oats','allergens','None','preparedAt',to_char((now()-interval '1 hour') at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"'),'bestBefore',to_char((now()+interval '1 day') at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"'),'storage','AMBIENT','storageHistory','Dry shelf','historyKnown',true,'sealed',true,'contaminationFree',true,'temperatureCelsius',22),
  'd2000000-0000-4000-8000-000000000099','d1000000-0000-4000-8000-000000000003');

insert into public.claims(id,listing_id,requester_user_id,requested_quantity,quantity,state,method) values
 ('d3000000-0000-4000-8000-000000000001','d2000000-0000-4000-8000-000000000002','d1000000-0000-4000-8000-000000000002',1,1,'RESERVED','SELF_PICKUP');

-- Owner photo upload on draft + updateDonation in place preserves photo.
set local role authenticated;
select set_config('request.jwt.claims','{"role":"authenticated","sub":"d1000000-0000-4000-8000-000000000001"}',true);
select lives_ok($$select public.orpon_photos('reservePhoto',jsonb_build_object('listingId','d2000000-0000-4000-8000-000000000001','photoId','d4000000-0000-4000-8000-000000000001','digest',repeat('b',64),'byteLength',10,'width',10,'height',10))$$,'Owner reserves photo on draft');
select lives_ok($$select public.orpon_rescue('updateDonation',jsonb_build_object(
  'id','d2000000-0000-4000-8000-000000000001','kind','ITEM','title','Updated draft with photo','description','Still has photo','category','BOOKS','unit','UNIT','quantity',3,'area','Dhanmondi',
  'publicPin',jsonb_build_object('latitude',23.75,'longitude',90.38),'pickupPointId','60000000-0000-4000-8000-000000000001',
  'pickupWindow',jsonb_build_object('start',to_char((now()+interval '1 hour') at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"'),'end',to_char((now()+interval '3 hours') at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"')),
  'condition','GOOD'))$$,'Updating draft with attached photo succeeds in place');
select ok(jsonb_array_length(public.orpon_rescue('getDonation','{"id":"d2000000-0000-4000-8000-000000000001"}')->'photos')=1,'Draft photo is preserved after edit');
select ok(public.orpon_rescue('getDonation','{"id":"d2000000-0000-4000-8000-000000000001"}')->'eligibleActions' @> '["UPLOAD_PHOTO","DELETE"]'::jsonb,'Owner sees UPLOAD_PHOTO and DELETE on unclaimed draft');

-- Owner can upload photo on published ITEM, blocked on published FOOD.
select lives_ok($$select public.orpon_photos('reservePhoto',jsonb_build_object('listingId','d2000000-0000-4000-8000-000000000002','photoId','d4000000-0000-4000-8000-000000000002','digest',repeat('c',64),'byteLength',10,'width',10,'height',10))$$,'Owner reserves photo on published non-food item');
select throws_ok($$select public.orpon_photos('reservePhoto',jsonb_build_object('listingId','d2000000-0000-4000-8000-000000000003','photoId','d4000000-0000-4000-8000-000000000003','digest',repeat('d',64),'byteLength',10,'width',10,'height',10))$$,'P0001','CONFLICT','Published food listing freezes photo uploads');

-- Owner cannot hard-delete listing with claims or incidents, gets DELETE not offered.
select ok(not (public.orpon_rescue('getDonation','{"id":"d2000000-0000-4000-8000-000000000002"}')->'eligibleActions' @> '["DELETE"]'::jsonb),'Claimed listing does not expose DELETE');
select throws_ok($$select public.orpon_rescue('deleteDonation','{"id":"d2000000-0000-4000-8000-000000000002","reason":"Try deleting claimed item"}')$$,'P0001','CONFLICT','Claimed listing cannot be hard-deleted');
reset role;
insert into public.incidents(batch_id,reporter_id,state,reason) values
 ('d2000000-0000-4000-8000-000000000099','d1000000-0000-4000-8000-000000000003','QUARANTINED','Synthetic batch incident');
set local role authenticated;
select set_config('request.jwt.claims','{"role":"authenticated","sub":"d1000000-0000-4000-8000-000000000001"}',true);
select throws_ok($$select public.orpon_rescue('deleteDonation','{"id":"d2000000-0000-4000-8000-000000000003","reason":"Try deleting incident batch"}')$$,'P0001','CONFLICT','Batch with incident cannot be hard-deleted');

-- Unrelated user denied delete/cancel/photo removal.
select set_config('request.jwt.claims','{"role":"authenticated","sub":"d1000000-0000-4000-8000-000000000002"}',true);
select throws_ok($$select public.orpon_rescue('deleteDonation','{"id":"d2000000-0000-4000-8000-000000000001","reason":"Unauthorized delete"}')$$,'P0001','NOT_FOUND','Unrelated user cannot delete listing');
select throws_ok($$select public.orpon_rescue('donationAction','{"id":"d2000000-0000-4000-8000-000000000002","action":"CANCEL","reason":"Unauthorized cancel"}')$$,'P0001','NOT_FOUND','Unrelated user cannot cancel listing');
select throws_ok($$select public.orpon_photos('removePhoto','{"listingId":"d2000000-0000-4000-8000-000000000002","photoId":"d4000000-0000-4000-8000-000000000002"}')$$,'P0001','NOT_FOUND','Unrelated user cannot remove photo');

-- Admin can remove photo, cancel claimed listing, and delete unclaimed listing.
select set_config('request.jwt.claims','{"role":"authenticated","sub":"d1000000-0000-4000-8000-000000000003"}',true);
select ok(public.orpon_rescue('getDonation','{"id":"d2000000-0000-4000-8000-000000000001"}')->'eligibleActions' @> '["CANCEL","DELETE"]'::jsonb,'Admin receives CANCEL and DELETE on unclaimed listing');
select lives_ok($$select public.orpon_photos('removePhoto','{"listingId":"d2000000-0000-4000-8000-000000000002","photoId":"d4000000-0000-4000-8000-000000000002"}')$$,'Admin can remove photo on another user listing');
select lives_ok($$select public.orpon_photos('discardPhoto','{"listingId":"d2000000-0000-4000-8000-000000000002","photoId":"d4000000-0000-4000-8000-000000000002"}')$$,'Admin can discard deleting photo row');
select is(public.orpon_rescue('donationAction','{"id":"d2000000-0000-4000-8000-000000000002","action":"CANCEL","reason":"Missing proper photo moderation"}')->>'status','CANCELLED','Admin can cancel another user listing');
select is(public.orpon_rescue('deleteDonation','{"id":"d2000000-0000-4000-8000-000000000001","reason":"Synthetic cleanup no claims"}')->>'deleted','true','Admin can delete unclaimed listing with photos');

reset role;
select is((select count(*) from public.listings where id='d2000000-0000-4000-8000-000000000001'),0::bigint,'Deleted listing is removed from database');

select * from finish();
rollback;
