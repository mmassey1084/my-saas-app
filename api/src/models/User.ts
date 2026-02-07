/**
 * User Model Class
 * Represents a user in the system with authentication and profile data
 * Follows Single Responsibility Principle - handles user data and auth-related logic
 */

import { IUser, UserRole } from '../../../shared/types';
import bcrypt from 'bcrypt';

export class User implements IUser {
  public readonly id: string;
  public email: string;
  public passwordHash: string;
  public firstName: string;
  public lastName: string;
  public role: UserRole;
  public emailVerified: boolean;
  public readonly createdAt: Date;
  public updatedAt: Date;
  public lastLoginAt?: Date;
  public metadata?: Record<string, unknown>;

  // Static factory method for creating new users
  public static async create(
    email: string,
    password: string,
    firstName: string,
    lastName: string,
    role: UserRole = UserRole.USER
  ): Promise<User> {
    const passwordHash = await bcrypt.hash(password, 10);
    
    return new User({
      id: crypto.randomUUID(),
      email: email.toLowerCase().trim(),
      passwordHash,
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      role,
      emailVerified: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }

  constructor(data: Partial<IUser> & { email: string; passwordHash: string }) {
    this.id = data.id || crypto.randomUUID();
    this.email = data.email;
    this.passwordHash = data.passwordHash;
    this.firstName = data.firstName || '';
    this.lastName = data.lastName || '';
    this.role = data.role || UserRole.USER;
    this.emailVerified = data.emailVerified || false;
    this.createdAt = data.createdAt || new Date();
    this.updatedAt = data.updatedAt || new Date();
    this.lastLoginAt = data.lastLoginAt;
    this.metadata = data.metadata;
  }

  // Authentication methods
  public async verifyPassword(password: string): Promise<boolean> {
    return bcrypt.compare(password, this.passwordHash);
  }

  public async changePassword(newPassword: string): Promise<void> {
    this.passwordHash = await bcrypt.hash(newPassword, 10);
    this.markUpdated();
  }

  // Profile methods
  public updateProfile(updates: { firstName?: string; lastName?: string; email?: string }): void {
    if (updates.firstName) this.firstName = updates.firstName.trim();
    if (updates.lastName) this.lastName = updates.lastName.trim();
    if (updates.email) this.email = updates.email.toLowerCase().trim();
    this.markUpdated();
  }

  public verifyEmail(): void {
    this.emailVerified = true;
    this.markUpdated();
  }

  public recordLogin(): void {
    this.lastLoginAt = new Date();
    this.markUpdated();
  }

  // Role-based access control
  public hasRole(role: UserRole): boolean {
    return this.role === role;
  }

  public hasAnyRole(roles: UserRole[]): boolean {
    return roles.includes(this.role);
  }

  public canAccessAdminPanel(): boolean {
    return [UserRole.ADMIN, UserRole.MANAGER, UserRole.SUPPORT].includes(this.role);
  }

  public promoteTo(role: UserRole): void {
    if (this.role === UserRole.ADMIN) {
      throw new Error('Cannot modify admin user role');
    }
    this.role = role;
    this.markUpdated();
  }

  // Utility methods
  public getFullName(): string {
    return `${this.firstName} ${this.lastName}`.trim();
  }

  public getInitials(): string {
    return `${this.firstName.charAt(0)}${this.lastName.charAt(0)}`.toUpperCase();
  }

  public toJSON(): Omit<IUser, 'passwordHash'> {
    const { passwordHash, ...userWithoutPassword } = this;
    return userWithoutPassword as Omit<IUser, 'passwordHash'>;
  }

  private markUpdated(): void {
    this.updatedAt = new Date();
  }
}

// User Builder Pattern for complex user creation
export class UserBuilder {
  private email: string = '';
  private password: string = '';
  private firstName: string = '';
  private lastName: string = '';
  private role: UserRole = UserRole.USER;
  private metadata: Record<string, unknown> = {};

  public setEmail(email: string): this {
    this.email = email;
    return this;
  }

  public setPassword(password: string): this {
    this.password = password;
    return this;
  }

  public setName(firstName: string, lastName: string): this {
    this.firstName = firstName;
    this.lastName = lastName;
    return this;
  }

  public setRole(role: UserRole): this {
    this.role = role;
    return this;
  }

  public setMetadata(metadata: Record<string, unknown>): this {
    this.metadata = metadata;
    return this;
  }

  public async build(): Promise<User> {
    if (!this.email || !this.password) {
      throw new Error('Email and password are required');
    }
    const user = await User.create(this.email, this.password, this.firstName, this.lastName, this.role);
    user.metadata = this.metadata;
    return user;
  }
}
