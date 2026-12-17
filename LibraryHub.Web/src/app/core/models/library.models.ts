export interface Page<T> {
  data: T[];
  totalCount: number;
}

export interface Author {
  id: number;
  firstName: string;
  lastName: string;
  biography: string | null;
}
export type AuthorInput = Omit<Author, 'id'>;

export interface Category {
  id: number;
  name: string;
  description: string | null;
  createdAt: string;
}
export type CategoryInput = Pick<Category, 'name' | 'description'>;

export interface Book {
  id: number;
  title: string;
  isbn: string;
  price: number;
  totalCopies: number;
  availableCopies: number;
  createdAt: string;
  authorId: number;
  authorName: string;
  categoryId: number;
  categoryName: string;
}
export interface BookInput {
  title: string;
  isbn: string;
  price: number;
  totalCopies: number;
  availableCopies: number;
  authorId: number;
  categoryId: number;
}

export interface Member {
  id: number;
  membershipNumber: string;
  applicationUserId: string;
  fullName: string | null;
  email: string | null;
  membershipDate: string;
  isActive: boolean;
}
export interface MemberCreateInput {
  applicationUserId: string;
  membershipNumber: string;
  isActive: boolean;
}
export interface MemberUpdateInput {
  membershipNumber: string;
  isActive: boolean;
}

export interface Loan {
  id: number;
  bookId: number;
  bookTitle: string;
  memberId: number;
  loanDate: string;
  dueDate: string;
  returnDate: string | null;
  status: string;
}
export interface LoanInput {
  bookId: number;
  memberId: number;
  dueDate: string;
}

export interface ManagedUser {
  id: string;
  userName: string;
  email: string;
  fullName: string;
  roles: string[];
}

export interface PopularBook {
  bookId: number;
  title: string;
  isbn: string;
  totalCopies: number;
  borrowCount: number;
}

export interface MemberActivity {
  memberId: number;
  membershipNumber: string;
  loanCount: number;
  overdueCount: number;
}

export interface BorrowRequest {
  id: number;
  bookId: number;
  bookTitle: string;
  memberId: number;
  memberName: string;
  membershipNumber: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  requestedAt: string;
  processedAt: string | null;
  rejectionReason: string | null;
}

export interface AvailableUser {
  id: string;
  fullName: string | null;
  email: string | null;
}

export interface MembershipRequest {
  id: number;
  applicationUserId: string;
  fullName: string | null;
  email: string | null;
  status: 'Pending' | 'Approved' | 'Rejected';
  requestedAt: string;
  processedAt: string | null;
  rejectionReason: string | null;
}
