-- =============================================================================
-- 수선집 플랫폼 테스트 데이터 시드
-- 실행: psql $DATABASE_URL -f scripts/seed-test-data.sql
-- 멱등성: 동일 이름/이메일 충돌 시 SKIP (ON CONFLICT DO NOTHING)
-- 주의: 기존 데이터(user 1-12, shop 1-3, expert 1-4)는 유지
-- =============================================================================

-- ──────────────────────────────────────────────────────────────────────────────
-- 1. 신규 업장 7개 (신발·안경·시계·주얼리·리폼·의류+리폼)
-- ──────────────────────────────────────────────────────────────────────────────
INSERT INTO shops (name, address, lat, lng, phone, business_hours, categories, tags, is_public, region)
VALUES
  ('서울신발공방',   '서울시 종로구 인사동길 12',       37.5742, 126.9846, '02-743-2211', '평일 10:00-20:00 / 토 10:00-18:00',                   ARRAY['신발'],        ARRAY['핸드메이드','장인'],     true, '종로구'),
  ('슈케어클리닉',   '서울시 강남구 압구정로 88',        37.5270, 127.0280, '02-547-8833', '평일 11:00-21:00 / 주말 11:00-19:00',                  ARRAY['신발'],        ARRAY['명품','클리닝'],         true, '강남구'),
  ('안경나라',       '서울시 용산구 한강대로 234',       37.5349, 126.9648, '02-794-5522', '평일 10:00-20:00 / 일 휴무',                           ARRAY['안경'],        ARRAY['피팅','맞춤'],           true, '용산구'),
  ('타임워치수선',   '서울시 종로구 종로 51',            37.5707, 126.9842, '02-732-7799', '평일 10:00-19:00 / 주말 11:00-17:00',                  ARRAY['시계'],        ARRAY['오버홀','기계식'],       true, '종로구'),
  ('황금반지주얼리', '서울시 중구 을지로 55',            37.5660, 126.9847, '02-2266-3311','평일 10:00-19:00 / 주말 11:00-18:00',                  ARRAY['주얼리'],      ARRAY['귀금속','도금'],         true, '중구'),
  ('리폼스튜디오',   '서울시 마포구 연남동 239-5',       37.5617, 126.9226, '02-333-9944', '평일 11:00-20:00 / 토 11:00-18:00 / 일 휴무',          ARRAY['리폼'],        ARRAY['업사이클','커스텀'],     true, '마포구'),
  ('강남수선달인',   '서울시 강남구 역삼로 152',         37.5000, 127.0374, '02-556-1188', '평일 09:00-21:00 / 주말 10:00-18:00',                  ARRAY['의류','리폼'], ARRAY['당일수선','전품목'],     true, '강남구')
ON CONFLICT DO NOTHING;

-- ──────────────────────────────────────────────────────────────────────────────
-- 2. 신규 전문가 8명 (각 업장에 1-2명, 전원 APPROVED)
--    비밀번호: test1234 (bcrypt 해시)
-- ──────────────────────────────────────────────────────────────────────────────
DO $$
DECLARE
  pw_hash TEXT := '$2b$10$6uAD3aD79KFbsOD1CkVMmed1anvhZW1apcXUN0h29rAsKwxFH0SNi';
  shop_shoe1   INT;
  shop_shoe2   INT;
  shop_glasses INT;
  shop_watch   INT;
  shop_jewelry INT;
  shop_reform  INT;
  shop_multi   INT;
BEGIN
  SELECT id INTO shop_shoe1   FROM shops WHERE name = '서울신발공방'   LIMIT 1;
  SELECT id INTO shop_shoe2   FROM shops WHERE name = '슈케어클리닉'   LIMIT 1;
  SELECT id INTO shop_glasses FROM shops WHERE name = '안경나라'       LIMIT 1;
  SELECT id INTO shop_watch   FROM shops WHERE name = '타임워치수선'   LIMIT 1;
  SELECT id INTO shop_jewelry FROM shops WHERE name = '황금반지주얼리' LIMIT 1;
  SELECT id INTO shop_reform  FROM shops WHERE name = '리폼스튜디오'   LIMIT 1;
  SELECT id INTO shop_multi   FROM shops WHERE name = '강남수선달인'   LIMIT 1;

  INSERT INTO experts (name, email, phone, approval_status, specialties, service_categories, shop_id, password)
  VALUES
    ('한상철', 'han@suseon.kr',   '010-3344-5566', 'APPROVED', ARRAY['신발'],         ARRAY['신발'],         shop_shoe1,   pw_hash),
    ('오유미', 'oh@suseon.kr',    '010-4455-6677', 'APPROVED', ARRAY['신발'],         ARRAY['신발'],         shop_shoe2,   pw_hash),
    ('정민수', 'jeong@suseon.kr', '010-5566-7788', 'APPROVED', ARRAY['안경'],         ARRAY['안경'],         shop_glasses, pw_hash),
    ('유재혁', 'yoo@suseon.kr',   '010-6677-8899', 'APPROVED', ARRAY['시계'],         ARRAY['시계'],         shop_watch,   pw_hash),
    ('나현정', 'na@suseon.kr',    '010-7788-9900', 'APPROVED', ARRAY['주얼리'],       ARRAY['주얼리'],       shop_jewelry, pw_hash),
    ('임도현', 'lim@suseon.kr',   '010-8899-0011', 'APPROVED', ARRAY['리폼'],         ARRAY['리폼'],         shop_reform,  pw_hash),
    ('서지현', 'seo@suseon.kr',   '010-9900-1122', 'APPROVED', ARRAY['의류','리폼'],  ARRAY['의류','리폼'],  shop_multi,   pw_hash),
    ('박찬우', 'park2@suseon.kr', '010-1122-3344', 'APPROVED', ARRAY['의류'],         ARRAY['의류'],         shop_multi,   pw_hash)
  ON CONFLICT (email) DO NOTHING;
END $$;

-- ──────────────────────────────────────────────────────────────────────────────
-- 3. 전문가 서비스 (constants.ts CATEGORY_FILTER_OPTIONS 값과 정확히 일치)
-- ──────────────────────────────────────────────────────────────────────────────
DO $$
DECLARE
  e_han    INT; e_oh      INT; e_jeong   INT; e_yoo  INT;
  e_na     INT; e_lim     INT; e_seo     INT; e_park INT;
BEGIN
  SELECT id INTO e_han   FROM experts WHERE email = 'han@suseon.kr'   LIMIT 1;
  SELECT id INTO e_oh    FROM experts WHERE email = 'oh@suseon.kr'    LIMIT 1;
  SELECT id INTO e_jeong FROM experts WHERE email = 'jeong@suseon.kr' LIMIT 1;
  SELECT id INTO e_yoo   FROM experts WHERE email = 'yoo@suseon.kr'   LIMIT 1;
  SELECT id INTO e_na    FROM experts WHERE email = 'na@suseon.kr'    LIMIT 1;
  SELECT id INTO e_lim   FROM experts WHERE email = 'lim@suseon.kr'   LIMIT 1;
  SELECT id INTO e_seo   FROM experts WHERE email = 'seo@suseon.kr'   LIMIT 1;
  SELECT id INTO e_park  FROM experts WHERE email = 'park2@suseon.kr' LIMIT 1;

  INSERT INTO expert_services (expert_id, title, category, description, price_min, price_max, is_active)
  VALUES
    -- 한상철 · 서울신발공방 (신발)
    (e_han, '밑창교체',     '신발', '낡은 밑창을 새것으로 교체합니다',       30000,  80000, true),
    (e_han, '힐수선/교체',  '신발', '굽 수선 및 교체',                       15000,  50000, true),
    (e_han, '접착수선',     '신발', '접착 불량 부위 보강',                   10000,  25000, true),
    (e_han, '가죽복원',     '신발', '가죽 손상 부위 복원',                   20000,  60000, true),
    (e_han, '클리닝',       '신발', '전문 세척 및 관리',                     15000,  40000, true),
    -- 오유미 · 슈케어클리닉 (신발)
    (e_oh,  '밑창보강',     '신발', '밑창 마모 방지 보강',                   20000,  50000, true),
    (e_oh,  '스웨이드복원', '신발', '스웨이드 소재 복원',                    30000,  70000, true),
    (e_oh,  '부분염색',     '신발', '손상 부위 부분 염색',                   25000,  60000, true),
    (e_oh,  '클리닝',       '신발', '명품 신발 전문 세척',                   30000,  80000, true),
    (e_oh,  '방수코팅',     '신발', '방수 스프레이 및 코팅',                 15000,  30000, true),
    -- 정민수 · 안경나라 (안경)
    (e_jeong, '피팅/정렬',       '안경', '얼굴 맞춤 피팅 조절',              5000,  15000, true),
    (e_jeong, '코패드교체',      '안경', '코 받침 교체',                     3000,  10000, true),
    (e_jeong, '다리수선/교체',   '안경', '안경다리 수선 및 교체',            10000,  40000, true),
    (e_jeong, '나사/부품교체',   '안경', '나사 및 소부품 교체',               3000,  10000, true),
    (e_jeong, '힌지수선',        '안경', '접이 힌지 수선',                   10000,  30000, true),
    (e_jeong, '세척/클리닝',     '안경', '초음파 세척',                       5000,  10000, true),
    -- 유재혁 · 타임워치수선 (시계)
    (e_yoo, '배터리교체', '시계', '전자식 시계 배터리 교체',                  5000,  15000, true),
    (e_yoo, '오버홀',     '시계', '기계식 시계 전체 분해 정비',             100000, 300000, true),
    (e_yoo, '유리교체',   '시계', '시계 글라스 교체',                       30000, 100000, true),
    (e_yoo, '줄교체',     '시계', '시계줄 교체',                            20000,  80000, true),
    (e_yoo, '폴리싱',     '시계', '케이스·버클 광택 복원',                  30000,  80000, true),
    (e_yoo, '방수점검',   '시계', '방수 기능 점검 및 보강',                 20000,  50000, true),
    -- 나현정 · 황금반지주얼리 (주얼리)
    (e_na, '사이즈조절', '주얼리', '반지·팔찌 사이즈 조정',                 15000,  50000, true),
    (e_na, '도금',       '주얼리', '금·로듐 도금',                          30000, 100000, true),
    (e_na, '클리닝',     '주얼리', '귀금속 전문 세척',                      10000,  25000, true),
    (e_na, '체인수리',   '주얼리', '끊어진 체인 연결 및 수리',              15000,  40000, true),
    (e_na, '폴리싱',     '주얼리', '광택 복원',                             15000,  40000, true),
    (e_na, '스톤세팅',   '주얼리', '보석 재세팅',                           30000, 150000, true),
    -- 임도현 · 리폼스튜디오 (리폼)
    (e_lim, '핏변경',                '리폼', '전체 핏 리폼',                30000,  80000, true),
    (e_lim, '기장변형',              '리폼', '기장 커스텀 변형',             20000,  50000, true),
    (e_lim, '디자인변경',            '리폼', '디자인 전체 변경',             50000, 150000, true),
    (e_lim, '업사이클링(의류→소품)', '리폼', '옷을 에코백·파우치 등으로 제작',40000, 100000, true),
    (e_lim, '소재교체',              '리폼', '안감·겉감 소재 교체',          40000, 120000, true),
    -- 서지현 · 강남수선달인 (의류+리폼)
    (e_seo, '기장수선',   '의류', '바지·치마 기장 조절',                    10000,  20000, true),
    (e_seo, '허리수선',   '의류', '허리 사이즈 조절',                       15000,  30000, true),
    (e_seo, '품/어깨수선','의류', '품·어깨 폭 수선',                        20000,  40000, true),
    (e_seo, '핏변경',     '리폼', '전체 실루엣 리폼',                       40000,  80000, true),
    (e_seo, '소재교체',   '리폼', '원단 소재 부분 교체',                    35000,  80000, true),
    -- 박찬우 · 강남수선달인 (의류+리폼)
    (e_park, '지퍼수선',             '의류', '지퍼 교체 및 수선',            15000,  30000, true),
    (e_park, '찢김/터짐수선',        '의류', '봉제 및 찢김 보수',            10000,  25000, true),
    (e_park, '안감수선',             '의류', '안감 덧댐 및 교체',            20000,  50000, true),
    (e_park, '기장변형',             '리폼', '기장 커스텀 변형',             20000,  50000, true),
    (e_park, '구조변경(주머니/트임)','리폼', '주머니 추가 및 트임 변경',     30000,  70000, true)
  ON CONFLICT DO NOTHING;
END $$;

-- ──────────────────────────────────────────────────────────────────────────────
-- 4. 신규 고객 유저 5명 (비밀번호: test1234)
-- ──────────────────────────────────────────────────────────────────────────────
INSERT INTO users (name, email, phone, login_method, has_password, password_hash)
VALUES
  ('이준혁', 'junhyuk.lee@gmail.com',  '010-1234-5001', 'email', true, '$2b$10$6uAD3aD79KFbsOD1CkVMmed1anvhZW1apcXUN0h29rAsKwxFH0SNi'),
  ('김소연', 'soyeon.kim@naver.com',   '010-1234-5002', 'email', true, '$2b$10$6uAD3aD79KFbsOD1CkVMmed1anvhZW1apcXUN0h29rAsKwxFH0SNi'),
  ('박건우', 'geonwoo.park@kakao.com', '010-1234-5003', 'email', true, '$2b$10$6uAD3aD79KFbsOD1CkVMmed1anvhZW1apcXUN0h29rAsKwxFH0SNi'),
  ('최유나', 'yuna.choi@gmail.com',    '010-1234-5004', 'email', true, '$2b$10$6uAD3aD79KFbsOD1CkVMmed1anvhZW1apcXUN0h29rAsKwxFH0SNi'),
  ('정다은', 'daeun.jung@naver.com',   '010-1234-5005', 'email', true, '$2b$10$6uAD3aD79KFbsOD1CkVMmed1anvhZW1apcXUN0h29rAsKwxFH0SNi')
ON CONFLICT (email) DO NOTHING;

-- ──────────────────────────────────────────────────────────────────────────────
-- 5. 리뷰 33개 (업장별 3-5개, 평점 3-5점 분포, 한국어 실감 내용)
-- ──────────────────────────────────────────────────────────────────────────────
DO $$
DECLARE
  s2   INT; s3   INT;
  s_shoe1 INT; s_shoe2 INT; s_glasses INT;
  s_watch INT; s_jewelry INT; s_reform INT; s_multi INT;
  e1 INT; e2 INT; e4 INT;
  e_han INT; e_oh INT; e_jeong INT; e_yoo INT;
  e_na INT; e_lim INT; e_seo INT; e_park INT;
BEGIN
  SELECT id INTO s2       FROM shops WHERE name = '홍길동 수선집'   LIMIT 1;
  SELECT id INTO s3       FROM shops WHERE name = '명품수선소'       LIMIT 1;
  SELECT id INTO s_shoe1  FROM shops WHERE name = '서울신발공방'     LIMIT 1;
  SELECT id INTO s_shoe2  FROM shops WHERE name = '슈케어클리닉'     LIMIT 1;
  SELECT id INTO s_glasses FROM shops WHERE name = '안경나라'        LIMIT 1;
  SELECT id INTO s_watch  FROM shops WHERE name = '타임워치수선'     LIMIT 1;
  SELECT id INTO s_jewelry FROM shops WHERE name = '황금반지주얼리'  LIMIT 1;
  SELECT id INTO s_reform FROM shops WHERE name = '리폼스튜디오'     LIMIT 1;
  SELECT id INTO s_multi  FROM shops WHERE name = '강남수선달인'     LIMIT 1;

  SELECT id INTO e1    FROM experts WHERE email = 'kim@example.com'   LIMIT 1;
  SELECT id INTO e2    FROM experts WHERE email = 'lee@example.com'   LIMIT 1;
  SELECT id INTO e4    FROM experts WHERE email = 'choi@example.com'  LIMIT 1;
  SELECT id INTO e_han  FROM experts WHERE email = 'han@suseon.kr'    LIMIT 1;
  SELECT id INTO e_oh   FROM experts WHERE email = 'oh@suseon.kr'     LIMIT 1;
  SELECT id INTO e_jeong FROM experts WHERE email = 'jeong@suseon.kr' LIMIT 1;
  SELECT id INTO e_yoo  FROM experts WHERE email = 'yoo@suseon.kr'    LIMIT 1;
  SELECT id INTO e_na   FROM experts WHERE email = 'na@suseon.kr'     LIMIT 1;
  SELECT id INTO e_lim  FROM experts WHERE email = 'lim@suseon.kr'    LIMIT 1;
  SELECT id INTO e_seo  FROM experts WHERE email = 'seo@suseon.kr'    LIMIT 1;
  SELECT id INTO e_park FROM experts WHERE email = 'park2@suseon.kr'  LIMIT 1;

  INSERT INTO reviews (user_id, shop_id, expert_id, rating, content, photos, created_at)
  VALUES
    -- 홍길동 수선집
    (1,  s2, e1, 5, '기장수선 맡겼는데 완전 깔끔하게 해주셨어요. 핏이 너무 예뻐졌습니다. 다음에도 꼭 올게요!', ARRAY['https://picsum.photos/seed/review1a/400/400','https://picsum.photos/seed/review1b/400/400'], NOW() - INTERVAL '30 days'),
    (3,  s2, e2, 5, '드레스 허리 수선인데 원단 결이 완벽하게 맞아요. 장인 솜씨가 느껴집니다 진짜로.', NULL, NOW() - INTERVAL '25 days'),
    (5,  s2, e1, 4, '지퍼가 고장났는데 당일에 처리해주셔서 너무 편했어요. 가격도 합리적입니다.', ARRAY['https://picsum.photos/seed/review3a/400/400'], NOW() - INTERVAL '18 days'),
    (7,  s2, e2, 5, '오래된 코트 품 줄이는 작업 맡겼는데 새옷처럼 됐어요! 솔직히 기대 이상입니다.', ARRAY['https://picsum.photos/seed/review4a/400/400','https://picsum.photos/seed/review4b/400/400','https://picsum.photos/seed/review4c/400/400'], NOW() - INTERVAL '12 days'),
    (13, s2, e1, 4, '소매 수선 빠르게 잘 해주셨어요. 친절하시고 설명도 잘 해주셔서 믿음이 갔습니다.', NULL, NOW() - INTERVAL '5 days'),
    -- 명품수선소
    (2,  s3, e4, 5, '샤넬 가방 가죽 복원 맡겼는데 진짜 새것처럼 됐어요. 가격이 좀 있지만 완전 값어치 해요.', ARRAY['https://picsum.photos/seed/review6a/400/400','https://picsum.photos/seed/review6b/400/400'], NOW() - INTERVAL '28 days'),
    (6,  s3, e4, 5, '루이비통 가방 손잡이 교체 맡겼어요. 원본이랑 차이가 없어서 깜짝 놀랐습니다.', ARRAY['https://picsum.photos/seed/review7a/400/400'], NOW() - INTERVAL '20 days'),
    (9,  s3, e4, 4, '명품가방 세탁 서비스 이용했는데 냄새도 없어지고 깨끗해졌어요. 재방문 의사 있습니다.', NULL, NOW() - INTERVAL '10 days'),
    (14, s3, e4, 3, '수선 결과는 좋은데 예약 대기가 너무 길었어요. 결과물에는 만족합니다.', NULL, NOW() - INTERVAL '3 days'),
    -- 서울신발공방
    (4,  s_shoe1, e_han, 5, '구두 밑창 교체해주셨는데 10년은 더 신을 수 있겠어요. 장인 정신이 느껴집니다!', ARRAY['https://picsum.photos/seed/review10a/400/400','https://picsum.photos/seed/review10b/400/400'], NOW() - INTERVAL '35 days'),
    (8,  s_shoe1, e_han, 5, '힐이 완전 닳았는데 새것처럼 복원해주셨어요. 가격도 착하고 친절하십니다.', NULL, NOW() - INTERVAL '22 days'),
    (11, s_shoe1, e_han, 4, '가죽 복원은 잘 되었는데 완성까지 좀 시간이 걸렸어요. 결과물은 만족스럽습니다.', ARRAY['https://picsum.photos/seed/review12a/400/400'], NOW() - INTERVAL '14 days'),
    (15, s_shoe1, e_han, 5, '클리닝 서비스 대박이에요. 흰 운동화 하얗게 돌아왔습니다. 자주 이용할게요!', ARRAY['https://picsum.photos/seed/review13a/400/400','https://picsum.photos/seed/review13b/400/400','https://picsum.photos/seed/review13c/400/400'], NOW() - INTERVAL '4 days'),
    -- 슈케어클리닉
    (1,  s_shoe2, e_oh, 5, '에르메스 샌들 클리닝 맡겼는데 진짜 새제품 같아졌어요. 명품 신발은 여기!', ARRAY['https://picsum.photos/seed/review14a/400/400'], NOW() - INTERVAL '40 days'),
    (10, s_shoe2, e_oh, 5, '스웨이드 부츠 복원 믿고 맡겼는데 완벽하게 살아났어요. 이제 여기만 올 것 같아요.', NULL, NOW() - INTERVAL '17 days'),
    (16, s_shoe2, e_oh, 4, '방수코팅까지 해주셔서 비 오는 날도 안심이에요. 세심한 서비스에 감사합니다.', ARRAY['https://picsum.photos/seed/review16a/400/400','https://picsum.photos/seed/review16b/400/400'], NOW() - INTERVAL '7 days'),
    -- 안경나라
    (2,  s_glasses, e_jeong, 5, '피팅 서비스 받았는데 안경이 안 흘러내려요. 이게 제대로 된 피팅이구나 싶었습니다.', NULL, NOW() - INTERVAL '32 days'),
    (5,  s_glasses, e_jeong, 5, '다리가 부러진 안경 수선해주셨는데 완전히 멀쩡해졌어요. 빠르고 저렴해서 좋아요.', ARRAY['https://picsum.photos/seed/review18a/400/400'], NOW() - INTERVAL '19 days'),
    (12, s_glasses, e_jeong, 4, '코패드 교체하고 착용감이 훨씬 좋아졌어요. 친절하게 설명해주셔서 좋았습니다.', NULL, NOW() - INTERVAL '8 days'),
    -- 타임워치수선
    (3,  s_watch, e_yoo, 5, '오메가 오버홀 받았는데 시계가 새것처럼 돌아가요. 전문성이 엄청나십니다.', ARRAY['https://picsum.photos/seed/review20a/400/400','https://picsum.photos/seed/review20b/400/400'], NOW() - INTERVAL '45 days'),
    (7,  s_watch, e_yoo, 5, '배터리 교체가 이렇게 저렴한 줄 몰랐어요. 친절하고 빠르게 해주셨습니다.', NULL, NOW() - INTERVAL '23 days'),
    (13, s_watch, e_yoo, 4, '시계줄 교체했는데 착용감이 달라졌어요. 가격 대비 퀄리티가 너무 좋습니다.', NULL, NOW() - INTERVAL '9 days'),
    (17, s_watch, e_yoo, 5, '유리 교체 후 시계가 너무 이뻐졌어요. 앞으로 시계 관련은 다 여기서 할 것 같습니다!', ARRAY['https://picsum.photos/seed/review23a/400/400'], NOW() - INTERVAL '2 days'),
    -- 황금반지주얼리
    (4,  s_jewelry, e_na, 5, '결혼반지 사이즈 줄였는데 자연스럽게 잘 해주셨어요. 솜씨가 정말 대단하십니다.', ARRAY['https://picsum.photos/seed/review24a/400/400','https://picsum.photos/seed/review24b/400/400'], NOW() - INTERVAL '38 days'),
    (8,  s_jewelry, e_na, 5, '목걸이 체인 끊어졌는데 1시간 만에 고쳐주셨어요. 저렴하고 친절하셔서 단골 결정!', NULL, NOW() - INTERVAL '16 days'),
    (14, s_jewelry, e_na, 4, '도금 서비스 받았는데 금색이 예쁘게 살아났어요. 조금 기다렸지만 결과는 만족합니다.', ARRAY['https://picsum.photos/seed/review26a/400/400'], NOW() - INTERVAL '6 days'),
    -- 리폼스튜디오
    (6,  s_reform, e_lim, 5, '10년 된 청바지를 미니스커트로 리폼했는데 완전 힙해졌어요. 아이디어도 같이 제안해주셨어요!', ARRAY['https://picsum.photos/seed/review27a/400/400','https://picsum.photos/seed/review27b/400/400','https://picsum.photos/seed/review27c/400/400'], NOW() - INTERVAL '42 days'),
    (11, s_reform, e_lim, 5, '낡은 가죽 재킷을 에코백으로 업사이클링했는데 세상에 하나뿐인 가방이 생겼어요.', ARRAY['https://picsum.photos/seed/review28a/400/400'], NOW() - INTERVAL '21 days'),
    (15, s_reform, e_lim, 4, '디자인 변경 상담이 꼼꼼하게 진행됐어요. 완성품도 기대 이상으로 나왔습니다.', NULL, NOW() - INTERVAL '11 days'),
    -- 강남수선달인
    (9,  s_multi, e_seo,  5, '기장수선 퀄리티가 진짜 최고예요. 다른 곳이랑 비교 불가입니다. 빠르고 저렴해요.', NULL, NOW() - INTERVAL '33 days'),
    (12, s_multi, e_park, 5, '찢어진 패딩 수선했는데 찢어진 부분이 어딘지 모를 정도로 깔끔해졌어요.', ARRAY['https://picsum.photos/seed/review31a/400/400','https://picsum.photos/seed/review31b/400/400'], NOW() - INTERVAL '24 days'),
    (16, s_multi, e_seo,  4, '허리 수선 만족스러워요. 자세히 상담해주셔서 원하는 대로 맞출 수 있었습니다.', NULL, NOW() - INTERVAL '13 days'),
    (17, s_multi, e_park, 5, '지퍼 교체 당일 완성이요! 바지 버리려고 했는데 살렸어요. 너무 감사합니다.', ARRAY['https://picsum.photos/seed/review33a/400/400'], NOW() - INTERVAL '1 day'),
    -- 수선의달인 (shop 1) - expert 미배치, expert_id NULL
    (2,  1, NULL, 4, '동네에서 오래된 수선집인데 솜씨가 믿음직스러워요. 청바지 기장 수선 잘 해주셨습니다.', NULL, NOW() - INTERVAL '50 days'),
    (4,  1, NULL, 3, '수선 결과는 괜찮은데 가게가 좀 낡고 접근성이 아쉬워요. 실력은 있으신 것 같습니다.', NULL, NOW() - INTERVAL '36 days'),
    (6,  1, NULL, 5, '어머니가 오래 다니시던 집인데 직접 가보니 정말 꼼꼼하게 해주시네요. 강력 추천합니다.', NULL, NOW() - INTERVAL '27 days'),
    (10, 1, NULL, 3, '기다리는 시간이 좀 길었어요. 수선 자체는 평균 이상이지만 예약 시스템이 아쉽습니다.', NULL, NOW() - INTERVAL '15 days')
  ON CONFLICT DO NOTHING;
END $$;

-- ──────────────────────────────────────────────────────────────────────────────
-- 6. 리뷰 → 예약 연동 (서비스 제목 표시용)
--    리뷰에 reservation_id가 없으면 해당 전문가의 서비스 중 하나로 예약을 생성 후 연결
-- ──────────────────────────────────────────────────────────────────────────────
DO $$
DECLARE
  r RECORD;
  new_res_id INT;
  svc_title TEXT;
  s_name TEXT;
  e_name TEXT;
  u_name TEXT;
BEGIN
  FOR r IN
    SELECT rv.id as review_id, rv.user_id, rv.shop_id, rv.expert_id
    FROM reviews rv
    WHERE rv.reservation_id IS NULL AND rv.expert_id IS NOT NULL
    ORDER BY rv.id
  LOOP
    SELECT es.title INTO svc_title
    FROM expert_services es
    WHERE es.expert_id = r.expert_id AND es.is_active = true
    ORDER BY random()
    LIMIT 1;

    IF svc_title IS NULL THEN
      svc_title := '수선';
    END IF;

    SELECT name INTO s_name FROM shops WHERE id = r.shop_id;
    SELECT name INTO e_name FROM experts WHERE id = r.expert_id;
    SELECT name INTO u_name FROM users WHERE id = r.user_id;

    INSERT INTO reservations (customer_id, customer_name, expert_id, expert_name, shop_id, shop_name, service_title, status, scheduled_at, created_at, updated_at)
    VALUES (r.user_id, COALESCE(u_name, '고객'), r.expert_id, COALESCE(e_name, '전문가'), r.shop_id, COALESCE(s_name, '업장'), svc_title, 'COMPLETED', NOW() - INTERVAL '60 days' * random(), NOW(), NOW())
    RETURNING id INTO new_res_id;

    UPDATE reviews SET reservation_id = new_res_id WHERE id = r.review_id;
  END LOOP;
END $$;

-- ──────────────────────────────────────────────────────────────────────────────
-- 검증 쿼리
-- ──────────────────────────────────────────────────────────────────────────────
SELECT
  (SELECT COUNT(*) FROM shops)                              AS total_shops,
  (SELECT COUNT(*) FROM experts WHERE approval_status = 'APPROVED') AS approved_experts,
  (SELECT COUNT(*) FROM expert_services)                    AS total_services,
  (SELECT COUNT(*) FROM users)                              AS total_users,
  (SELECT COUNT(*) FROM reviews)                            AS total_reviews,
  (SELECT COUNT(*) FROM reviews WHERE reservation_id IS NOT NULL) AS reviews_with_reservation,
  (SELECT COUNT(*) FROM reviews WHERE photos IS NOT NULL)   AS reviews_with_photos;
