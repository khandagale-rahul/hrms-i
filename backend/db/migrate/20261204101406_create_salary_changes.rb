class CreateSalaryChanges < ActiveRecord::Migration[8.1]
  def change
    create_table :salary_changes do |t|
      t.references :employee, null: false, foreign_key: true, index: false
      t.decimal :amount, precision: 12, scale: 2, null: false
      t.date :effective_on, null: false

      t.timestamps
    end
    add_index :salary_changes, [ :employee_id, :effective_on ], unique: true
    add_check_constraint :salary_changes, "amount > 0", name: "salary_changes_amount_positive"
  end
end
