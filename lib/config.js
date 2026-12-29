// 예약 규칙은 이 파일만 고치면 바뀝니다. 휴일과 사용 제한은 관리자 화면에서 등록합니다.
export const SITE_TITLE = '분석장비 예약';

// id는 DB에 저장되는 값이라 운영을 시작한 뒤에는 바꾸지 마세요.
// samples: 요일별로 측정할 수 있는 시료
export const EQUIPMENT = [
  { id: 'sem', name: 'SEM', detail: '주사전자현미경' },
  { id: 'xrd', name: 'XRD', detail: 'X선 회절분석기',
    samples: { 월: '파우더', 화: '파우더', 수: '파우더', 목: '박막', 금: '박막' } },
];

export const OPEN_HOUR = 9;   // 장비 사용 시작 시각
export const CLOSE_HOUR = 18; // 장비 사용 종료 시각

// 신청을 받는 시간(한국 시간). 매주 월요일 이 시각에 그 주 월~금 예약이 열립니다.
export const APPLY_FROM = '08:30';
export const APPLY_UNTIL = '18:00';

// 한도(장비마다 따로 계산). 넘어도 신청은 되고 관리자에게 '한도 초과'로 표시됩니다.
export const USER_DAY_HOURS = 4;  // 한 사람이 하루에
export const LAB_WEEK_HOURS = 12; // 한 연구실이 일주일에

// 해마다 날짜가 같은 공휴일(월-일). 설날, 추석, 대체공휴일 등은 관리자 화면에서 등록합니다.
export const FIXED_HOLIDAYS = {
  '01-01': '신정', '03-01': '삼일절', '05-05': '어린이날', '06-06': '현충일',
  '08-15': '광복절', '10-03': '개천절', '10-09': '한글날', '12-25': '성탄절',
};
