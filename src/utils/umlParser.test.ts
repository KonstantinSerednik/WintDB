import { describe, it, expect } from 'vitest';
import { parsePlantUML } from './umlParser';

describe('parsePlantUML', () => {
  it('должен парсить классы с атрибутами', () => {
    const input = `
@startuml
class User {
  +id: INTEGER
  +name: TEXT
  +email: TEXT
}
class Order {
  +id: INTEGER
  +user_id: INTEGER
  +total: DECIMAL
}
@enduml
`;
    const result = parsePlantUML(input);
    expect(result.classes).toHaveLength(2);
    expect(result.classes[0].name).toBe('User');
    expect(result.classes[0].attributes).toHaveLength(3);
    expect(result.classes[0].attributes[0].name).toBe('id');
    expect(result.classes[0].attributes[0].type).toBe('INTEGER');
    expect(result.classes[1].name).toBe('Order');
    expect(result.classes[1].attributes).toHaveLength(3);
  });

  it('должен парсить связь -- (ассоциация)', () => {
    const input = `
@startuml
class User {
  +id: INTEGER
}
class Order {
  +id: INTEGER
  +user_id: INTEGER
}
User -- Order : places
@enduml
`;
    const result = parsePlantUML(input);
    expect(result.relations).toHaveLength(1);
    expect(result.relations[0].source).toBe('User');
    expect(result.relations[0].target).toBe('Order');
    expect(result.relations[0].type).toBe('association');
    expect(result.relations[0].label).toBe('places');
  });

  it('должен парсить связь *-- (композиция)', () => {
    const input = `
@startuml
class Department {
  +id: INTEGER
}
class Employee {
  +id: INTEGER
}
Department *-- Employee
@enduml
`;
    const result = parsePlantUML(input);
    expect(result.relations).toHaveLength(1);
    expect(result.relations[0].source).toBe('Department');
    expect(result.relations[0].target).toBe('Employee');
    expect(result.relations[0].type).toBe('composition');
  });

  it('должен парсить связь --> (зависимость)', () => {
    const input = `
@startuml
class User {
  +id: INTEGER
}
class Address {
  +id: INTEGER
}
User --> Address
@enduml
`;
    const result = parsePlantUML(input);
    expect(result.relations).toHaveLength(1);
    expect(result.relations[0].source).toBe('User');
    expect(result.relations[0].target).toBe('Address');
  });

  it('должен парсить связь --|> (наследование)', () => {
    const input = `
@startuml
class Animal {
  +id: INTEGER
  +name: TEXT
}
class Cat {
  +breed: TEXT
}
Animal --|> Cat
@enduml
`;
    const result = parsePlantUML(input);
    expect(result.relations).toHaveLength(1);
    expect(result.relations[0].type).toBe('inheritance');
  });

  it('должен возвращать пустой результат для пустого ввода', () => {
    const result = parsePlantUML('');
    expect(result.classes).toHaveLength(0);
    expect(result.relations).toHaveLength(0);
  });

  it('должен парсить атрибуты с разной видимостью', () => {
    const input = `
@startuml
class Test {
  +publicField: TEXT
  -privateField: INTEGER
  #protectedField: REAL
}
@enduml
`;
    const result = parsePlantUML(input);
    expect(result.classes).toHaveLength(1);
    const attrs = result.classes[0].attributes;
    expect(attrs[0].visibility).toBe('public');
    expect(attrs[1].visibility).toBe('private');
    expect(attrs[2].visibility).toBe('protected');
  });
});