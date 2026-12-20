var express = require('express');
var fs = require('fs');
var path = require('path');
var multipart = require('connect-multiparty');
var createError = require('http-errors');
var client = require('../db/db');

var router = express.Router();

// 이미지 저장 경로 설정 (없으면 생성)
var imageDir = path.join(__dirname, '..', 'public', 'images');
if (!fs.existsSync(imageDir)) {
  fs.mkdirSync(imageDir, { recursive: true });
}
var multipartMiddleware = multipart({ uploadDir: imageDir });

// 업로드 파일 검사 후 'ISBN.확장자'로 파일명 변경
function saveImage(imgFile, isbn, callback) {
  if (!imgFile || imgFile.size === 0) {
    if (imgFile && imgFile.path) fs.unlink(imgFile.path, function () {});
    return callback(null, null);
  }

  if (!imgFile.type || imgFile.type.indexOf('image') === -1) {
    fs.unlink(imgFile.path, function () {});
    return callback(new Error('이미지 파일만 업로드 가능합니다.'));
  }

  var ext = path.extname(imgFile.name).toLowerCase() || '.png';
  var fileName = isbn.trim() + ext;
  var outputPath = path.join(imageDir, fileName);

  fs.rename(imgFile.path, outputPath, function (err) {
    if (err) return callback(err);
    callback(null, fileName);
  });
}

// 이미지 파일 삭제
function deleteImage(fileName) {
  if (!fileName) return;
  fs.unlink(path.join(imageDir, fileName), function (err) {
    if (err) console.log('이미지 삭제 실패:', fileName);
  });
}

// 도서 입력값 빈칸 및 숫자 체크
function checkBook(body) {
  if (!body.title || !body.author || !body.publisher || !body.pub_date || !body.tot_page || !body.isbn || !body.price) {
    return '모든 항목을 입력해주세요.';
  }
  if (isNaN(body.tot_page) || isNaN(body.price)) {
    return '쪽수와 정가는 숫자로 입력해야 합니다.';
  }
  return null;
}

// 1. 도서 목록 조회 (검색 + 도서별 리뷰 수 카운트)
router.get('/', function (req, res, next) {
  var searchFields = { title: 'b.title', author: 'b.author', publisher: 'b.publisher' };
  var field = searchFields[req.query.field] ? req.query.field : 'title';
  var keyword = (req.query.keyword || '').trim();

  var sql = 'SELECT b.book_id, b.title, b.author, b.publisher, b.pub_date, COUNT(r.review_no) AS review_cnt ' +
            'FROM book b LEFT JOIN book_review r ON b.book_id = r.book_id ';
  var params = [];

  if (keyword !== '') {
    sql += 'WHERE ' + searchFields[field] + ' LIKE ? ';
    params.push('%' + keyword + '%');
  }
  sql += 'GROUP BY b.book_id ORDER BY b.book_id ASC';

  client.query(sql, params, function (err, results) {
    if (err) {
      console.error(err);
      return next(err);
    }
    res.render('book_list', {
      data: results,
      field: field,
      keyword: keyword
    });
  });
});

// 2. 도서 추가 화면
router.get('/insert', function (req, res) {
  res.render('book_insert.html');
});

// 도서 추가 처리 (이미지 저장 후 DB insert)
router.post('/insert', multipartMiddleware, function (req, res, next) {
  var body = req.body;
  var imgFile = req.files ? req.files.image : null;

  var errMsg = checkBook(body);
  if (errMsg) {
    if (imgFile) fs.unlink(imgFile.path, function () {});
    return res.send('<script>alert("' + errMsg + '"); history.back();</script>');
  }

  saveImage(imgFile, body.isbn, function (err, fileName) {
    if (err) {
      return res.send('<script>alert("' + err.message + '"); history.back();</script>');
    }

    var sql = 'INSERT INTO book (title, author, publisher, pub_date, tot_page, isbn, price, image) VALUES (?, ?, ?, ?, ?, ?, ?, ?)';
    var params = [
      body.title.trim(),
      body.author.trim(),
      body.publisher.trim(),
      body.pub_date,
      parseInt(body.tot_page, 10),
      body.isbn.trim(),
      parseInt(body.price, 10),
      fileName || ''
    ];

    client.query(sql, params, function (err) {
      if (err) {
        console.error(err);
        deleteImage(fileName);
        return next(err);
      }
      res.redirect('/');
    });
  });
});

// 3. 도서 수정 화면 (기존 데이터 불러오기)
router.get('/edit/:id', function (req, res, next) {
  client.query('SELECT * FROM book WHERE book_id = ?', [req.params.id], function (err, results) {
    if (err) return next(err);
    if (results.length === 0) {
      return next(createError(404, '도서를 찾을 수 없습니다.'));
    }
    res.render('book_edit', { data: results[0] });
  });
});

// 도서 수정 처리 (새 이미지 있으면 교체, 없으면 기존 이미지 유지)
router.post('/edit/:id', multipartMiddleware, function (req, res, next) {
  var body = req.body;
  var id = req.params.id;
  var imgFile = req.files ? req.files.image : null;

  var errMsg = checkBook(body);
  if (errMsg) {
    if (imgFile) fs.unlink(imgFile.path, function () {});
    return res.send('<script>alert("' + errMsg + '"); history.back();</script>');
  }

  client.query('SELECT image FROM book WHERE book_id = ?', [id], function (err, results) {
    if (err) return next(err);
    if (results.length === 0) {
      return next(createError(404, '도서를 찾을 수 없습니다.'));
    }

    var oldImage = results[0].image;

    saveImage(imgFile, body.isbn, function (err, fileName) {
      if (err) {
        return res.send('<script>alert("' + err.message + '"); history.back();</script>');
      }

      var image = fileName || oldImage;
      var sql = 'UPDATE book SET title=?, author=?, publisher=?, pub_date=?, tot_page=?, isbn=?, price=?, image=? WHERE book_id=?';
      var params = [
        body.title.trim(),
        body.author.trim(),
        body.publisher.trim(),
        body.pub_date,
        parseInt(body.tot_page, 10),
        body.isbn.trim(),
        parseInt(body.price, 10),
        image,
        id
      ];

      client.query(sql, params, function (err) {
        if (err) {
          console.error(err);
          return next(err);
        }
        // 새 파일로 바뀌었으면 이전 파일 삭제
        if (fileName && oldImage && oldImage !== fileName) {
          deleteImage(oldImage);
        }
        res.redirect('/');
      });
    });
  });
});

// 4. 도서 삭제 (연결된 리뷰 -> 도서 데이터 -> 이미지 파일 순으로 삭제)
router.get('/delete/:id', function (req, res, next) {
  var id = req.params.id;

  client.query('SELECT image FROM book WHERE book_id = ?', [id], function (err, results) {
    if (err) return next(err);
    var image = results.length > 0 ? results[0].image : null;

    client.query('DELETE FROM book_review WHERE book_id = ?', [id], function (err) {
      if (err) return next(err);

      client.query('DELETE FROM book WHERE book_id = ?', [id], function (err) {
        if (err) return next(err);
        deleteImage(image);
        res.redirect('/');
      });
    });
  });
});

// 5. 도서 상세 정보 및 리뷰 목록 조회
router.get('/review/:id', function (req, res, next) {
  var id = req.params.id;

  client.query('SELECT * FROM book WHERE book_id = ?', [id], function (err, books) {
    if (err) return next(err);
    if (books.length === 0) {
      return next(createError(404, '도서를 찾을 수 없습니다.'));
    }

    client.query('SELECT * FROM book_review WHERE book_id = ? ORDER BY review_no ASC', [id], function (err, reviews) {
      if (err) return next(err);
      res.render('book_review', { book: books[0], reviews: reviews });
    });
  });
});

// 리뷰 등록 처리
router.post('/review/:id', function (req, res, next) {
  var id = req.params.id;
  var writer = (req.body.writer || '').trim();
  var content = (req.body.content || '').trim();

  if (!writer || !content) {
    return res.send('<script>alert("작성자와 내용을 모두 입력하세요."); history.back();</script>');
  }
  if (writer.length > 30 || content.length > 500) {
    return res.send('<script>alert("작성자는 30자, 내용은 500자 이내로 입력하세요."); history.back();</script>');
  }

  client.query('INSERT INTO book_review (writer, content, book_id) VALUES (?, ?, ?)', [writer, content, id], function (err) {
    if (err) return next(err);
    res.redirect('/review/' + id);
  });
});

// 6. 개별 리뷰 삭제
router.get('/review/:id/delete/:no', function (req, res, next) {
  client.query('DELETE FROM book_review WHERE review_no = ? AND book_id = ?', [req.params.no, req.params.id], function (err) {
    if (err) return next(err);
    res.redirect('/review/' + req.params.id);
  });
});

module.exports = router;