require "rails_helper"

RSpec.describe Employees::Create do
  let(:attributes) do
    {
      full_name: "Ana Lima",
      email: "ana@example.com",
      country_id: create(:country).id,
      department_id: create(:department).id,
      job_title_id: create(:job_title).id,
      hire_date: "2024-03-01",
      current_salary: "54000.50"
    }
  end

  it "saves the employee", :aggregate_failures do
    creation = described_class.new(attributes)

    expect(creation.call).to be(true)
    expect(creation.employee).to be_persisted
    expect(creation.employee).to have_attributes(full_name: "Ana Lima", current_salary: BigDecimal("54000.50"))
  end

  it "records the salary as the first salary change, dated the hire date" do
    creation = described_class.new(attributes)
    creation.call

    expect(creation.employee.salary_changes.pluck(:amount, :effective_on))
      .to eq([ [ BigDecimal("54000.50"), Date.new(2024, 3, 1) ] ])
  end

  context "with invalid details" do
    let(:creation) { described_class.new(attributes.merge(full_name: "", current_salary: "0")) }

    it "saves nothing and returns the errors", :aggregate_failures do
      expect { expect(creation.call).to be(false) }.not_to change(SalaryChange, :count)
      expect(Employee.count).to eq(0)
      expect(creation.employee.errors).to include(:full_name, :current_salary)
    end
  end

  context "when a duplicate email gets past the validation" do
    # Two saves racing: both pass the uniqueness validation, and the unique index stops the second.
    before do
      create(:employee, email: "ana@example.com")
      allow(Employee).to receive(:new).and_wrap_original do |original, *args|
        original.call(*args).tap { |employee| allow(employee).to receive(:valid?).and_return(true) }
      end
    end

    it "returns an email error and saves nothing", :aggregate_failures do
      creation = described_class.new(attributes)

      expect(creation.call).to be(false)
      expect(creation.employee.errors.details[:email]).to include(error: :taken)
      expect(SalaryChange.count).to eq(0)
    end
  end
end
