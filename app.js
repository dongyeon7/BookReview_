var createError = require('http-errors');
var express = require('express');
var path = require('path');
var cookieParser = require('cookie-parser');
var logger = require('morgan');
var dotenv = require('dotenv');
var ejs = require('ejs');

// 라우터에서 DB 환경변수를 바로 쓰므로 라우터 로드 전에 먼저 실행
dotenv.config();

var indexRouter = require('./routes/index');

var app = express();

// 개발/운영 모드 설정
app.settings.env = process.env.RUN_MODE || 'development';
console.log('실행 환경 : ' + app.get('env'));

// 뷰 엔진 설정 (html 파일에서도 ejs include를 쓰기 위해 매핑 추가)
app.set('views', path.join(__dirname, 'views'));  
app.set('view engine', 'ejs');
app.engine('html', ejs.renderFile);

// 하단 푸터(partials/footer.ejs)에서 공통으로 쓸 변수
app.locals.studentId = process.env.STUDENT_ID || '학번';
app.locals.studentName = process.env.STUDENT_NAME || '이름';
app.locals.year = new Date().getFullYear();

app.use(logger('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));

// 라우터 연결
app.use('/', indexRouter);

// 404 처리
app.use(function (req, res, next) {
  next(createError(404));
});

// 에러 핸들러
app.use(function (err, req, res, next) {
  res.locals.message = err.message;
  res.locals.error = req.app.get('env') === 'development' ? err : {};

  res.status(err.status || 500);
  res.render('error');
});

module.exports = app;