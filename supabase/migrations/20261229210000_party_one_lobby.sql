-- A matching display name locates a shared seat. Only the host can move it.
-- A request is NOT a member. It cannot see the room, play, or consume capacity.
CREATE TABLE public.party_phone_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  party_id uuid NOT NULL REFERENCES public.controller_parties(id) ON DELETE CASCADE,
  seat_id text NOT NULL,
  seat_name text NOT NULL,
  device_id text NOT NULL,
  proof bytea NOT NULL,
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '2 minutes'),
  UNIQUE(party_id,seat_id), UNIQUE(party_id,device_id)
);
ALTER TABLE public.party_phone_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.party_phone_requests FROM PUBLIC, anon, authenticated;

ALTER FUNCTION public.controller_party_snapshot(uuid) RENAME TO party_snapshot_before_phones;
REVOKE ALL ON FUNCTION public.party_snapshot_before_phones(uuid) FROM PUBLIC, anon, authenticated;
CREATE FUNCTION public.controller_party_snapshot(party_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
 SELECT public.party_snapshot_before_phones($1) ||
   CASE WHEN p.host_user_id=auth.uid() AND p.status<>'finished' THEN
     jsonb_build_object('phone_requests',COALESCE((
       SELECT jsonb_agg(jsonb_build_object('id',r.id,'seat',r.seat_id) ORDER BY r.expires_at)
       FROM public.party_phone_requests r JOIN public.controller_party_members m
         ON m.party_id=r.party_id AND m.player_id=r.seat_id
       WHERE r.party_id=p.id AND r.expires_at>now() AND m.left_at IS NULL
         AND NOT m.banned AND m.controlled_by=p.host_player_id AND m.pending_claim_user IS NULL AND m.name=r.seat_name
     ),'[]'::jsonb)) ELSE '{}'::jsonb END
 FROM public.controller_parties p WHERE p.id=$1
$$;
REVOKE ALL ON FUNCTION public.controller_party_snapshot(uuid) FROM PUBLIC, anon, authenticated;

ALTER FUNCTION public.controller_web_guest(text,text,jsonb) RENAME TO party_web_before_phones;
REVOKE ALL ON FUNCTION public.party_web_before_phones(text,text,jsonb) FROM PUBLIC, anon, authenticated;
CREATE FUNCTION public.controller_web_guest(action text,code text,payload jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  room public.controller_parties%ROWTYPE;
  target public.controller_party_members%ROWTYPE;
  req public.party_phone_requests%ROWTYPE;
  pid text := payload->>'player_id';
  nickname text := btrim(payload->>'name');
  proof bytea;
  matches integer;
BEGIN
  IF action IS DISTINCT FROM 'join' THEN
    RETURN public.party_web_before_phones(action,code,payload);
  END IF;
  IF code IS NULL OR code !~ '^[A-HJ-NP-Z2-9]{6}$' OR payload IS NULL OR octet_length(payload::text)>1024
    OR coalesce(pid,'') !~ '^player-[0-9a-f]{64}$' OR coalesce(payload->>'secret','') !~ '^[a-f0-9]{64}$'
    OR nickname IS NULL OR length(nickname) NOT BETWEEN 1 AND 24 OR nickname ~ '[[:cntrl:]]' THEN
    RAISE EXCEPTION 'not_allowed' USING ERRCODE='42501';
  END IF;
  SELECT p.* INTO room FROM public.controller_parties p WHERE p.code=$2 FOR UPDATE;
  IF NOT FOUND OR room.expires_at<=now() THEN RAISE EXCEPTION 'Party unavailable or expired' USING ERRCODE='22023'; END IF;
  -- Already admitted devices resume by identity, never by display name.
  IF EXISTS(SELECT 1 FROM public.controller_party_members m WHERE m.party_id=room.id AND m.player_id=pid AND m.left_at IS NULL) THEN
    RETURN public.party_web_before_phones(action,code,payload);
  END IF;
  IF room.status='finished' OR payload->>'invite' IS DISTINCT FROM room.web_invite::text THEN
    RAISE EXCEPTION 'Party unavailable or expired' USING ERRCODE='22023';
  END IF;
  proof := sha256(convert_to(payload->>'secret','UTF8'));
  DELETE FROM public.party_phone_requests r WHERE r.party_id=room.id AND
    (r.expires_at<=now() OR NOT EXISTS(
       SELECT 1 FROM public.controller_party_members m WHERE m.party_id=room.id AND m.player_id=r.seat_id
         AND m.name=r.seat_name AND m.controlled_by=room.host_player_id AND m.left_at IS NULL
         AND NOT m.banned AND m.pending_claim_user IS NULL));
  SELECT r.* INTO req FROM public.party_phone_requests r WHERE r.party_id=room.id AND r.device_id=pid;
  IF payload ? 'request_id' AND (req.id IS NULL OR req.id::text IS DISTINCT FROM payload->>'request_id') THEN
    RAISE EXCEPTION 'request_closed' USING ERRCODE='55000';
  END IF;
  IF req.id IS NOT NULL AND req.proof<>proof THEN RAISE EXCEPTION 'not_allowed' USING ERRCODE='42501'; END IF;
  SELECT count(*),min(m.player_id) INTO matches,target.player_id
    FROM public.controller_party_members m
    WHERE m.party_id=room.id AND m.left_at IS NULL AND NOT m.banned
      AND (room.host_plays OR m.player_id<>room.host_player_id)
      AND lower(regexp_replace(btrim(m.name),'[[:space:]]+',' ','g'))=lower(regexp_replace(nickname,'[[:space:]]+',' ','g'));
  IF req.id IS NOT NULL AND target.player_id IS DISTINCT FROM req.seat_id THEN
    RAISE EXCEPTION 'request_closed' USING ERRCODE='55000';
  END IF;
  IF matches=0 THEN RETURN public.party_web_before_phones(action,code,payload); END IF;
  SELECT m.* INTO target FROM public.controller_party_members m WHERE m.party_id=room.id AND m.player_id=target.player_id;
  IF matches<>1 OR target.controlled_by IS DISTINCT FROM room.host_player_id OR target.pending_claim_user IS NOT NULL
    OR EXISTS(SELECT 1 FROM public.controller_party_members m WHERE m.party_id=room.id AND (m.player_id=pid OR m.pending_claim_player=pid))
    OR EXISTS(SELECT 1 FROM public.controller_party_results s WHERE s.party_id=room.id AND s.scores ? pid) THEN
    RAISE EXCEPTION 'name_taken' USING ERRCODE='55000';
  END IF;
  IF req.id IS NULL THEN
    INSERT INTO public.party_phone_requests(party_id,seat_id,seat_name,device_id,proof)
      VALUES(room.id,target.player_id,target.name,pid,proof) ON CONFLICT DO NOTHING RETURNING * INTO req;
    IF NOT FOUND THEN RAISE EXCEPTION 'name_taken' USING ERRCODE='55000'; END IF;
    UPDATE public.controller_parties SET revision=revision+1 WHERE id=room.id;
  END IF;
  RETURN jsonb_build_object('phone_request',req.id);
END $$;
REVOKE ALL ON FUNCTION public.controller_web_guest(text,text,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.controller_web_guest(text,text,jsonb) TO anon, authenticated;

ALTER FUNCTION public.controller_party_request(text,text,jsonb) RENAME TO party_request_before_phones;
REVOKE ALL ON FUNCTION public.party_request_before_phones(text,text,jsonb) FROM PUBLIC, anon, authenticated;
CREATE FUNCTION public.controller_party_request(action text,code text DEFAULT NULL,payload jsonb DEFAULT '{}')
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  room public.controller_parties%ROWTYPE;
  req public.party_phone_requests%ROWTYPE;
  result jsonb;
BEGIN
  IF action IN ('add_guest','profile') AND payload ? 'name' THEN
    -- Let the existing RPC authorize and lock first. A collision rolls back
    -- that write as well, even with concurrent edits on the host and a phone.
    result := public.party_request_before_phones(action,code,payload);
    IF (SELECT count(*) FROM public.controller_party_members m
        JOIN public.controller_parties p ON p.id=m.party_id
        WHERE p.code=$2 AND m.left_at IS NULL AND NOT m.banned
          AND (p.host_plays OR m.player_id<>p.host_player_id)
          AND lower(regexp_replace(btrim(m.name),'[[:space:]]+',' ','g')) =
              lower(regexp_replace(btrim(payload->>'name'),'[[:space:]]+',' ','g'))) > 1 THEN
      RAISE EXCEPTION 'name_taken' USING ERRCODE='55000';
    END IF;
    RETURN result;
  END IF;
  IF action IS DISTINCT FROM 'phone_response' THEN
    RETURN public.party_request_before_phones(action,code,payload);
  END IF;
  SELECT p.* INTO room FROM public.controller_parties p WHERE p.code=$2 AND p.host_user_id=auth.uid()
    AND p.expires_at>now() AND p.status='lobby' FOR UPDATE;
  IF NOT FOUND OR coalesce(auth.jwt()->>'is_anonymous','false')='true' THEN
    RAISE EXCEPTION 'not_allowed' USING ERRCODE='42501';
  END IF;
  DELETE FROM public.party_phone_requests r WHERE r.party_id=room.id AND r.id::text=payload->>'request_id'
    RETURNING * INTO req;
  IF NOT FOUND THEN RETURN public.controller_party_snapshot(room.id); END IF;
  IF payload->'allow'='true'::jsonb AND req.expires_at>now() THEN
    IF EXISTS(SELECT 1 FROM public.controller_party_members m WHERE m.party_id=room.id AND (m.player_id=req.device_id OR m.pending_claim_player=req.device_id))
       OR EXISTS(SELECT 1 FROM public.controller_party_results s WHERE s.party_id=room.id AND s.scores ? req.device_id) THEN
      RAISE EXCEPTION 'seat_taken' USING ERRCODE='55000';
    END IF;
    UPDATE public.controller_party_members m SET controlled_by=NULL,web_secret_hash=req.proof,released_from_user=NULL
      WHERE m.party_id=room.id AND m.player_id=req.seat_id AND m.controlled_by=room.host_player_id AND m.name=req.seat_name
        AND m.left_at IS NULL AND NOT m.banned AND m.pending_claim_user IS NULL;
    IF FOUND THEN PERFORM public.controller_party_rekey(room.id,req.seat_id,req.device_id); END IF;
  END IF;
  UPDATE public.controller_parties SET revision=revision+1 WHERE id=room.id;
  RETURN public.controller_party_snapshot(room.id);
END $$;
REVOKE ALL ON FUNCTION public.controller_party_request(text,text,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.controller_party_request(text,text,jsonb) TO authenticated;

-- Double tap, lost HTTP acknowledgement or an authentication redirect must
-- reuse the same invite. Two different hosts may legitimately share a TV.
ALTER FUNCTION public.controller_party_upgrade(jsonb) RENAME TO party_upgrade_before_phones;
REVOKE ALL ON FUNCTION public.party_upgrade_before_phones(jsonb) FROM PUBLIC, anon, authenticated, service_role;
CREATE FUNCTION public.controller_party_upgrade(payload jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  existing uuid;
BEGIN
  IF auth.uid() IS NULL OR coalesce(auth.jwt()->>'is_anonymous','false')='true' THEN
    RAISE EXCEPTION 'not_allowed' USING ERRCODE='42501';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));
  SELECT p.id INTO existing FROM public.controller_parties p WHERE p.host_user_id=auth.uid()
    AND p.tv_code=upper(payload->>'tv_code') AND p.host_player_id=payload->>'player_id'
    AND p.local_started_at=to_timestamp((payload->>'local_started_at')::numeric/1000)
    AND p.expires_at>now() AND p.status<>'finished' LIMIT 1;
  IF existing IS NOT NULL THEN RETURN public.controller_party_snapshot(existing); END IF;
  RETURN public.party_upgrade_before_phones(payload);
END $$;
REVOKE ALL ON FUNCTION public.controller_party_upgrade(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.controller_party_upgrade(jsonb) TO authenticated, service_role;
