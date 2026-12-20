var mysql = require('mysql');

// .env 환경변수 기반 MySQL 연결 설정 (날짜는 'YYYY-MM-DD' 문자열 그대로 받도록 dateStrings 사용)
var client = mysql.createConnection({
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || '3306',
  user: process.env.DB_USERID,
  password: process.env.DB_PASSWD,
  database: process.env.DB_NAME,
  dateStrings: true
});

// 초기 DB 연결 시도 및 결과 출력
client.connect(function (err) {
  if (err) {
    console.log('데이터베이스 연결에 실패했습니다.');
    console.log(err);
  } else {
    console.log('데이터베이스 연결 성공 (DB : ' + process.env.DB_NAME + ')');
  }
});

// 실행 중 예기치 않은 DB 연결 오류 발생 시 서버 종료 방지용 로그 처리
client.on('error', function (err) {
  console.log('데이터베이스 연결 오류가 발생했습니다.');
  console.log(err);
});

module.exports = client;