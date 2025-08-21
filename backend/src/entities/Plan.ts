import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn } from 'typeorm';

@Entity('plans')
export class Plan {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ nullable: true })
  stripe_price_id?: string;

  @Column()
  name!: string;

  @Column('int')
  seat_limit!: number;

  // price in cents for deterministic arithmetic
  @Column('int', { default: 0 })
  price_cents!: number;

  // billing interval: monthly, yearly, once
  @Column({ type: 'text', default: 'monthly' })
  interval!: string;

  // JSON features: { messages_per_day: number, concurrent_connections: number, history_days: number, requests_per_minute: number }
  @Column({ type: 'jsonb', nullable: true })
  features?: any;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at!: Date;
}
