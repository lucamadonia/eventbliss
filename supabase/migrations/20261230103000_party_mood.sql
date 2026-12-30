-- One voluntary answer per independent controller after a completed game.
-- Individual choices stay off the public party snapshot, TV and realtime bus.
CREATE TABLE public.party_mood_votes (
  party_id uuid NOT NULL,
  match_id uuid NOT NULL,
  seat text NOT NULL,
  choice text NOT NULL CHECK (choice IN ('quiet','same','action','pause')),
  PRIMARY KEY (party_id,match_id,seat),
  FOREIGN KEY (party_id,match_id) REFERENCES public.controller_party_results(party_id,match_id) ON DELETE CASCADE
);
ALTER TABLE public.party_mood_votes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.party_mood_votes FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.party_mood(p_code text, p_match uuid, p_choice text DEFAULT NULL, p_web jsonb DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  room public.controller_parties%ROWTYPE;
  voter text;
  host boolean;
  mine text;
  trend text;
BEGIN
  SELECT * INTO room FROM public.controller_parties p WHERE p.code=p_code AND p.status='lobby'
    AND p.expires_at>now() FOR SHARE;
  IF NOT FOUND OR p_match IS NULL OR p_match IS DISTINCT FROM
    (SELECT match_id FROM public.controller_party_results r WHERE r.party_id=room.id ORDER BY created_at DESC,match_id DESC LIMIT 1)
    THEN RAISE EXCEPTION 'not_available' USING ERRCODE='42501'; END IF;
  IF p_web IS NOT NULL THEN
    -- Reuse the web controller's existing read authorization, including proof of device.
    PERFORM public.controller_web_guest('read',p_code,p_web);
    voter := p_web->>'player_id';
    host := false;
  ELSE
    IF auth.uid() IS NULL OR coalesce(auth.jwt()->>'is_anonymous','false')='true' THEN
      RAISE EXCEPTION 'not_allowed' USING ERRCODE='42501';
    END IF;
    SELECT player_id INTO voter FROM public.controller_party_members m WHERE m.party_id=room.id
      AND m.user_id=auth.uid() AND m.left_at IS NULL AND NOT m.banned;
    host := room.host_user_id=auth.uid();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.controller_party_members m WHERE m.party_id=room.id
    AND m.player_id=voter AND m.left_at IS NULL AND NOT m.banned AND m.controlled_by IS NULL)
    THEN RAISE EXCEPTION 'not_allowed' USING ERRCODE='42501'; END IF;
  IF p_choice IS NOT NULL THEN
    IF (host AND NOT room.host_plays) OR p_choice NOT IN ('quiet','same','action','pause')
      THEN RAISE EXCEPTION 'not_allowed' USING ERRCODE='42501'; END IF;
    INSERT INTO public.party_mood_votes(party_id,match_id,seat,choice)
      VALUES (room.id,p_match,voter,p_choice) ON CONFLICT DO NOTHING;
  END IF;
  SELECT choice INTO mine FROM public.party_mood_votes WHERE party_id=room.id AND match_id=p_match AND seat=voter;
  -- Only disclose a single, clear recommendation at three or more responses.
  IF host THEN
    WITH totals AS (SELECT choice,count(*) AS n FROM public.party_mood_votes
      WHERE party_id=room.id AND match_id=p_match GROUP BY choice)
    SELECT choice INTO trend FROM totals WHERE n=(SELECT max(n) FROM totals)
      AND (SELECT sum(n) FROM totals)>=3 AND (SELECT count(*) FROM totals WHERE n=(SELECT max(n) FROM totals))=1;
  END IF;
  RETURN jsonb_build_object('mine',mine,'trend',trend);
END $$;
REVOKE ALL ON FUNCTION public.party_mood(text,uuid,text,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.party_mood(text,uuid,text,jsonb) TO anon,authenticated;
