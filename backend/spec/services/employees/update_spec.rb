require "rails_helper"

RSpec.describe Employees::Update do
  let(:employee) { create(:employee, hire_date: Date.new(2024, 3, 1), current_salary: "50000.00") }
  let!(:starting_salary) { create(:salary_change, employee:, amount: "50000.00", effective_on: Date.new(2024, 3, 1)) }

  it "saves the new details", :aggregate_failures do
    department = create(:department)

    expect(described_class.new(employee, full_name: "Ana Souza", department_id: department.id).call).to be(true)
    expect(employee.reload).to have_attributes(full_name: "Ana Souza", department:)
  end

  it "returns the errors and saves nothing when the details are invalid", :aggregate_failures do
    update = described_class.new(employee, full_name: "", email: "not-an-email")

    expect(update.call).to be(false)
    expect(update.employee.errors).to include(:full_name, :email)
    expect(employee.reload.full_name).not_to eq("")
  end

  context "when the country changes" do
    it "accepts a country with the same currency" do
      country = create(:country, currency: employee.currency)

      expect(described_class.new(employee, country_id: country.id).call).to be(true)
    end

    it "rejects a country with a different currency, which would change what the salary means", :aggregate_failures do
      update = described_class.new(employee, country_id: create(:country).id)

      expect(update.call).to be(false)
      expect(update.employee.errors[:country_id]).to eq([ "can't change to a country with a different currency" ])
    end
  end

  it "reads the hire date under a lock, so an edit from an outdated copy still moves the starting salary", :aggregate_failures do
    outdated = Employee.find(employee.id)
    described_class.new(Employee.find(employee.id), hire_date: "2024-03-10").call

    expect(described_class.new(outdated, hire_date: "2024-03-05").call).to be(true)
    expect(starting_salary.reload.effective_on).to eq(Date.new(2024, 3, 5))
  end

  context "when the hire date is corrected" do
    before { create(:salary_change, employee:, amount: "55000.00", effective_on: Date.new(2025, 4, 1)) }

    it "moves the starting salary to the new hire date", :aggregate_failures do
      expect(described_class.new(employee, hire_date: "2024-03-10").call).to be(true)
      expect(employee.reload.hire_date).to eq(Date.new(2024, 3, 10))
      expect(starting_salary.reload.effective_on).to eq(Date.new(2024, 3, 10))
    end

    it "moves it to an earlier date too" do
      described_class.new(employee, hire_date: "2023-12-01").call

      expect(starting_salary.reload.effective_on).to eq(Date.new(2023, 12, 1))
    end

    %w[2025-04-01 2025-05-01].each do |hire_date|
      it "rejects #{hire_date}, on or after a later salary change", :aggregate_failures do
        update = described_class.new(employee, hire_date:)

        expect(update.call).to be(false)
        expect(update.employee.errors[:hire_date]).to eq([ "must be before the salary change on 1 April 2025" ])
        expect(starting_salary.reload.effective_on).to eq(Date.new(2024, 3, 1))
      end
    end

    it "leaves the salary history alone when the rest of the update is invalid", :aggregate_failures do
      expect(described_class.new(employee, hire_date: "2024-03-10", email: "").call).to be(false)
      expect(starting_salary.reload.effective_on).to eq(Date.new(2024, 3, 1))
    end
  end

  context "when the employee has left" do
    let(:employee) { create(:employee, :left, hire_date: Date.new(2024, 3, 1), left_on: Date.new(2025, 1, 31)) }

    it "accepts a hire date up to the leaving date" do
      expect(described_class.new(employee, hire_date: "2025-01-31").call).to be(true)
    end

    it "rejects a hire date after the leaving date, under the hire date", :aggregate_failures do
      update = described_class.new(employee, hire_date: "2025-02-01")

      expect(update.call).to be(false)
      expect(update.employee.errors.to_hash).to eq(hire_date: [ "must be on or before the leaving date (31 January 2025)" ])
      expect(starting_salary.reload.effective_on).to eq(Date.new(2024, 3, 1))
    end

    it "shows only the salary change error when the hire date passes both", :aggregate_failures do
      create(:salary_change, employee:, amount: "55000.00", effective_on: Date.new(2024, 9, 1))
      update = described_class.new(employee, hire_date: "2025-02-01")

      expect(update.call).to be(false)
      expect(update.employee.errors.to_hash).to eq(hire_date: [ "must be before the salary change on 1 September 2024" ])
    end
  end

  it "keeps the salary history when the hire date is unchanged" do
    described_class.new(employee, hire_date: "2024-03-01", full_name: "Ana Souza").call

    expect(starting_salary.reload.effective_on).to eq(Date.new(2024, 3, 1))
  end

  context "when a duplicate email gets past the validation" do
    # Two saves racing: both pass the uniqueness validation, and the unique index stops the second.
    before do
      create(:employee, email: "ana@example.com")
      allow(employee).to receive(:valid?).and_return(true)
    end

    it "returns an email error and doesn't move the starting salary", :aggregate_failures do
      update = described_class.new(employee, email: "ana@example.com", hire_date: "2024-03-10")

      expect(update.call).to be(false)
      expect(update.employee.errors.details[:email]).to include(error: :taken)
      expect(starting_salary.reload.effective_on).to eq(Date.new(2024, 3, 1))
    end
  end
end
