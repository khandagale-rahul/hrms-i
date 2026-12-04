require "rails_helper"

RSpec.describe Employees::Search do
  def search(**params)
    described_class.new(params).call
  end

  describe "search text" do
    let!(:ana) { create(:employee, full_name: "Ana Lima") }
    let!(:bruno) { create(:employee, full_name: "Bruno Costa") }

    it "returns everyone when it is blank" do
      expect(search(q: "  ")).to contain_exactly(ana, bruno)
    end

    it "matches part of the name, ignoring case" do
      expect(search(q: "LIM")).to contain_exactly(ana)
    end

    it "matches part of the employee code" do
      expect(search(q: bruno.employee_code.downcase)).to contain_exactly(bruno)
    end

    it "ignores surrounding spaces" do
      expect(search(q: "  bruno ")).to contain_exactly(bruno)
    end

    it "treats % and _ as plain characters" do
      percent = create(:employee, full_name: "Percent % Sign")

      expect([ search(q: "%"), search(q: "_") ]).to eq([ [ percent ], [] ])
    end
  end

  describe "filters" do
    let(:country) { create(:country) }
    let(:department) { create(:department) }
    let(:job_title) { create(:job_title) }

    it "filters by country" do
      match = create(:employee, country:)
      create(:employee)

      expect(search(country_id: country.id.to_s)).to contain_exactly(match)
    end

    it "filters by department" do
      match = create(:employee, department:)
      create(:employee)

      expect(search(department_id: department.id.to_s)).to contain_exactly(match)
    end

    it "filters by job title" do
      match = create(:employee, job_title:)
      create(:employee)

      expect(search(job_title_id: job_title.id.to_s)).to contain_exactly(match)
    end

    it "filters by status" do
      leaver = create(:employee, :left)
      active = create(:employee)

      expect([ search(status: "left"), search(status: "active") ]).to eq([ [ leaver ], [ active ] ])
    end

    it "ignores an unknown status" do
      employees = [ create(:employee, :left), create(:employee) ]

      expect(search(status: "retired")).to match_array(employees)
    end

    it "ignores blank filters" do
      employee = create(:employee)

      expect(search(country_id: "", department_id: "", job_title_id: "", status: "")).to contain_exactly(employee)
    end

    context "with the search text and every filter" do
      let!(:match) { create(:employee, full_name: "Ana Lima", country:, department:, job_title:) }

      before do
        create(:employee, :left, full_name: "Ana Lima", country:, department:, job_title:)
        create(:employee, full_name: "Ana Lima", country:, department:)
        create(:employee, full_name: "Bruno Costa", country:, department:, job_title:)
      end

      it "returns only employees that match all of them" do
        result = search(q: "ana", country_id: country.id.to_s, department_id: department.id.to_s,
          job_title_id: job_title.id.to_s, status: "active")

        expect(result).to contain_exactly(match)
      end
    end
  end

  describe "sorting" do
    let(:usd) { create(:currency, usd_rate: "1") }
    let(:jpy) { create(:currency, usd_rate: "0.0063") }
    let!(:yuki) { create(:employee, full_name: "Yuki", country: create(:country, currency: jpy), current_salary: "10000000.00") }
    let!(:ben) { create(:employee, full_name: "Ben", country: create(:country, currency: usd), current_salary: "90000.00") }
    let!(:cara) { create(:employee, full_name: "Cara", country: create(:country, currency: usd), current_salary: "50000.00") }

    it "orders by employee code by default" do
      expect(search).to eq([ yuki, ben, cara ])
    end

    it "sorts by name" do
      expect([ search(sort: "name"), search(sort: "name", direction: "desc") ]).to eq([ [ ben, cara, yuki ], [ yuki, cara, ben ] ])
    end

    it "sorts by salary in USD, so currencies compare fairly" do
      # Yuki: 10,000,000 JPY ≈ 63,000 USD, between Cara and Ben.
      expect([ search(sort: "salary"), search(sort: "salary", direction: "desc") ]).to eq([ [ cara, yuki, ben ], [ ben, yuki, cara ] ])
    end

    it "breaks ties by employee code" do
      twin = create(:employee, full_name: "Ben", country: ben.country, current_salary: "90000.00")

      expect(search(sort: "name").first(2)).to eq([ ben, twin ])
    end

    it "falls back to the default order for an unknown sort" do
      expect(search(sort: "email")).to eq([ yuki, ben, cara ])
    end

    it "replaces any order already on the scope" do
      result = described_class.new({ sort: "name" }, scope: Employee.order(id: :desc)).call

      expect(result).to eq([ ben, cara, yuki ])
    end

    it "sorts ascending for an unknown direction" do
      expect(search(sort: "name", direction: "sideways")).to eq([ ben, cara, yuki ])
    end
  end

  it "accepts string keys, as controller params give them" do
    employee = create(:employee, full_name: "Ana Lima")
    create(:employee)

    expect(described_class.new({ "q" => "ana" }).call).to contain_exactly(employee)
  end
end
