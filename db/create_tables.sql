-- 1. 데이터베이스 생성 
CREATE DATABASE IF NOT EXISTS bookdb DEFAULT CHARACTER SET utf8mb4;
USE bookdb;

-- 2. 도서 테이블 
create table book (
    book_id int not null auto_increment primary key,
    title varchar(100) not null,
    author varchar(30) not null,
    publisher varchar(30) not null,
    pub_date date not null,
    tot_page int not null,
    isbn varchar(15) not null,
    price int not null,
    image varchar(100) not null);

-- 3. 도서 리뷰 테이블 (book_id 로 book 테이블과 관계를 맺음)
create table book_review (
    review_no int not null auto_increment primary key,
    writer varchar(30) not null,
    content varchar(500) not null,
    book_id int not null,
    foreign key (book_id) references book(book_id) );

-- 4. 테스트용 예시 데이터

insert into book (title, author, publisher, pub_date, tot_page, isbn, price, image) values
 ('모던 웹을 위한 Node.js 프로그래밍 3판', '윤인성', '한빛미디어', '2019-04-15', 544, '9788968482946', 26000, ''),
 ('Node.js 교과서', '조현영', '길벗', '2020-07-15', 648, '9791165212308', 32400, ''),
 ('Node.js 디자인 패턴 바이블', 'Mario Casciaro', '영진닷컴', '2021-05-20', 756, '9788931464283', 34000, '');

insert into book_review (writer, content, book_id) values
 ('유하나', '입문 교재로 좋습니다.', 1),
 ('조은희', '어렵습니다. 설명이 좀 쉬웠으면 합니다.', 1),
 ('유하나', 'node.js의 깊이 있는 학습이 가능합니다.', 2);

-- 확인
select * from book;
select * from book_review;
