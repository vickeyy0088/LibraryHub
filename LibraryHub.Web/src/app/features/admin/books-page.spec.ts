import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { BooksPage } from './books-page';

describe('BooksPage next ISBN', () => {
  function setup() {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    const fixture = TestBed.createComponent(BooksPage);
    fixture.detectChanges();
    const element: HTMLElement = fixture.nativeElement;
    const http = TestBed.inject(HttpTestingController);
    const isbn = () => element.querySelector<HTMLInputElement>('#isbn')!;
    const addBook = () => {
      element.querySelector<HTMLButtonElement>('.page-head button')!.click();
      fixture.detectChanges();
    };
    const answer = (value: string) => {
      http.expectOne('/api/books/next-isbn').flush({ success: true, message: 'ok', data: value });
      fixture.detectChanges();
    };
    return { fixture, isbn, addBook, answer };
  }

  it('fills the ISBN when the new book form opens', () => {
    const { isbn, addBook, answer } = setup();

    addBook();
    answer('9781000000091');

    expect(isbn().value).toBe('9781000000091');
  });

  it('keeps an ISBN typed before the number arrives', () => {
    const { isbn, addBook, answer } = setup();

    addBook();
    isbn().value = '123';
    isbn().dispatchEvent(new Event('input'));
    answer('9781000000091');

    expect(isbn().value).toBe('123');
  });
});
